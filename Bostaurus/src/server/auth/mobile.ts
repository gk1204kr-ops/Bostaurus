import "server-only";

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { loadAccess, staffInclude } from "./access";
import { authPolicy, hashPassword, verifyPassword } from "./password";
import { createCustomerSession, mobileTokenHash, type CustomerAccess } from "./customer";
import {
  customerRegistrationSchema,
  customerEmailSchema,
  customerEmailVerificationSchema,
  customerPasswordRecoverySchema,
  mobileCredentialLoginSchema,
  normalizePhone,
} from "@/server/modules/customer/schemas";
import { customerDto } from "@/server/modules/customer/service";
import { sendCustomerAccountEmail } from "@/server/modules/customer/email";
import {
  consumeEmailOtp,
  deliverEmailOtp,
  emailOtpKey,
  emailOtpPolicy,
  issueEmailOtp,
  requestEmailOtp,
} from "./email-otp";

const dummyHash = bcrypt.hashSync("unusable-mobile-credential-for-timing", authPolicy.bcryptCost);
const accountTokenMs = 30 * 60 * 1000;

export type MobilePrincipal =
  | ({
      accountType: "CUSTOMER";
      name: string;
      roles: string[];
      permissions: string[];
      zones: never[];
    } & CustomerAccess)
  | ({ accountType: "STAFF"; phone: string | null } & NonNullable<
      Awaited<ReturnType<typeof loadAccess>>
    >);

function phoneCandidate(identifier: string) {
  try {
    return normalizePhone(identifier);
  } catch {
    return null;
  }
}

function customerPrincipal(customer: Awaited<ReturnType<typeof customerDto>>): MobilePrincipal {
  return {
    accountType: "CUSTOMER",
    id: customer.id,
    loginId: customer.loginId,
    phone: customer.phone,
    email: customer.email,
    fullName: customer.fullName,
    name: customer.fullName,
    roles: [],
    permissions: [],
    zones: [],
  };
}

async function principalFor(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
): Promise<MobilePrincipal> {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user?.isActive) throw new AppError("AUTHENTICATION_REQUIRED");
  if (user.accountType === "STAFF") {
    const access = await loadAccess(db, userId);
    if (!access) throw new AppError("FORBIDDEN");
    return { accountType: "STAFF", phone: user.phone, ...access };
  }
  if (user.isStaff) throw new AppError("FORBIDDEN");
  return customerPrincipal(await customerDto(db, userId));
}

export async function loginMobile(db: PrismaClient, raw: unknown, requestId: string) {
  const input = parseInput(mobileCredentialLoginSchema, raw);
  const identifier = input.identifier.trim().toLowerCase();
  const phone = phoneCandidate(identifier);
  const result = await db.$transaction(
    async (tx) => {
      const candidate = await tx.user.findFirst({
        where: {
          ...(input.accountType ? { accountType: input.accountType } : {}),
          OR: [{ loginId: identifier }, { email: identifier }, ...(phone ? [{ phone }] : [])],
        },
        include: staffInclude,
      });
      if (candidate) {
        await tx.$lock(`user-auth:${candidate.id}`);
      }
      const user = candidate
        ? await tx.user.findUnique({ where: { id: candidate.id }, include: staffInclude })
        : null;
      const now = new Date();
      if (
        !user?.isActive ||
        !user.passwordHash ||
        (user.accountType === "CUSTOMER" && !user.emailVerifiedAt) ||
        (user.lockedUntil && user.lockedUntil > now)
      ) {
        await verifyPassword(input.password, dummyHash);
        return null;
      }
      if (!(await verifyPassword(input.password, user.passwordHash))) {
        const failures =
          (user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedAttempts) + 1;
        await tx.user.update({
          where: { id: user.id },
          data: {
            failedAttempts: failures,
            lockedUntil:
              failures >= authPolicy.failureLimit
                ? new Date(now.getTime() + authPolicy.lockoutMs)
                : null,
          },
        });
        return null;
      }
      const principal = await principalFor(tx, user.id);
      const tokens = await createCustomerSession(tx, user.id);
      await tx.user.update({
        where: { id: user.id },
        data: { failedAttempts: 0, lockedUntil: null },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          action: "MOBILE_CREDENTIAL_LOGIN",
          resourceType: "User",
          resourceId: user.id,
          requestId,
        },
      });
      return { principal, tokens };
    },
    { maxWait: 30000, timeout: 30000 },
  );
  if (!result) throw new AppError("INVALID_CREDENTIALS");
  return result;
}

export async function registerCustomer(db: PrismaClient, raw: unknown, requestId: string) {
  const input = parseInput(customerRegistrationSchema, raw);
  const passwordHash = await hashPassword(input.password);
  try {
    const account = await db.$transaction(
      async (tx) => {
        const user = await tx.user.create({
          data: {
            passwordHash,
            email: input.email,
            name: input.fullName,
            isStaff: false,
            accountType: "CUSTOMER",
            customerProfile: {
              create: { fullName: input.fullName, email: input.email },
            },
          },
        });
        const token =
          input.verificationMethod === "EMAIL_LINK"
            ? await createAccountToken(tx, user.id, "EMAIL_VERIFICATION")
            : null;
        const otp =
          input.verificationMethod === "EMAIL_OTP"
            ? await issueEmailOtp(tx, input.email, "EMAIL_VERIFICATION")
            : null;
        await tx.auditLog.create({
          data: {
            actorUserId: user.id,
            action: "CUSTOMER_CREDENTIAL_REGISTERED",
            resourceType: "User",
            resourceId: user.id,
            requestId,
          },
        });
        return { userId: user.id, email: input.email, token, otp };
      },
      { maxWait: 30000, timeout: 30000 },
    );
    if (input.verificationMethod === "EMAIL_OTP") {
      const verificationEmailSent = await deliverEmailOtp(
        db,
        account.email,
        "EMAIL_VERIFICATION",
        account.otp,
      );
      return {
        verificationRequired: true,
        email: account.email,
        verificationEmailSent,
        ...emailOtpPolicy,
      };
    }
    await sendCustomerAccountEmail(account.email, "verify", account.token!);
    return { verificationRequired: true, email: account.email };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
      throw new AppError("CONFLICT");
    throw error;
  }
}

async function createAccountToken(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET",
) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.customerAccountToken.updateMany({
    where: { userId, purpose, usedAt: null },
    data: { usedAt: now },
  });
  await db.customerAccountToken.create({
    data: {
      userId,
      purpose,
      tokenHash: mobileTokenHash(token),
      expiresAt: new Date(now.getTime() + accountTokenMs),
    },
  });
  return token;
}

export async function resendCustomerVerification(db: PrismaClient, raw: unknown) {
  const input = parseInput(customerEmailSchema, raw);
  if (input.verificationMethod === "EMAIL_OTP")
    return requestEmailOtp(db, input.email, "EMAIL_VERIFICATION");
  const user = await db.user.findUnique({ where: { email: input.email } });
  if (user?.accountType === "CUSTOMER" && !user.emailVerifiedAt) {
    const token = await db.$transaction((tx) =>
      createAccountToken(tx, user.id, "EMAIL_VERIFICATION"),
    );
    await sendCustomerAccountEmail(input.email, "verify", token);
  }
  return { accepted: true };
}

export async function verifyCustomerEmail(db: PrismaClient, raw: unknown, requestId: string) {
  const input = parseInput(customerEmailVerificationSchema, raw);
  if ("otp" in input) {
    await consumeEmailOtp(db, input.email, input.otp, "EMAIL_VERIFICATION", async (tx, userId) => {
      const now = new Date();
      await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: now } });
      await tx.customerAccountToken.updateMany({
        where: { userId, purpose: "EMAIL_VERIFICATION", usedAt: null },
        data: { usedAt: now },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: "CUSTOMER_EMAIL_VERIFIED",
          resourceType: "User",
          resourceId: userId,
          requestId,
        },
      });
    });
    return { verified: true, signInRequired: true };
  }
  const tokenHash = mobileTokenHash(input.token);
  const record = await db.customerAccountToken.findUnique({ where: { tokenHash } });
  const now = new Date();
  if (
    !record ||
    record.purpose !== "EMAIL_VERIFICATION" ||
    record.usedAt ||
    record.expiresAt <= now
  )
    throw new AppError("VALIDATION_ERROR");
  await db.$transaction(async (tx) => {
    const claimed = await tx.customerAccountToken.updateMany({
      where: { id: record.id, purpose: "EMAIL_VERIFICATION", usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (!claimed.count) throw new AppError("VALIDATION_ERROR");
    await tx.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: now } });
    await tx.auditLog.create({
      data: {
        actorUserId: record.userId,
        action: "CUSTOMER_EMAIL_VERIFIED",
        resourceType: "User",
        resourceId: record.userId,
        requestId,
      },
    });
  });
  return { verified: true, signInRequired: true };
}

export async function requestCustomerPasswordReset(db: PrismaClient, raw: unknown) {
  const input = parseInput(customerEmailSchema, raw);
  if (input.verificationMethod === "EMAIL_OTP")
    return requestEmailOtp(db, input.email, "PASSWORD_RESET");
  const user = await db.user.findUnique({ where: { email: input.email } });
  if (user?.accountType === "CUSTOMER" && user.passwordHash && user.emailVerifiedAt) {
    const token = await db.$transaction((tx) => createAccountToken(tx, user.id, "PASSWORD_RESET"));
    await sendCustomerAccountEmail(input.email, "reset", token);
  }
  return { accepted: true };
}

export async function resetCustomerPassword(db: PrismaClient, raw: unknown, requestId: string) {
  const input = parseInput(customerPasswordRecoverySchema, raw);
  if ("otp" in input) {
    const passwordHash = await hashPassword(input.password);
    await consumeEmailOtp(db, input.email, input.otp, "PASSWORD_RESET", async (tx, userId) => {
      const now = new Date();
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, failedAttempts: 0, lockedUntil: null },
      });
      await tx.customerAccountToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: now },
      });
      await tx.customerSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.customerOtpChallenge.updateMany({
        where: {
          normalizedPhone: {
            in: [
              emailOtpKey(input.email, "PASSWORD_RESET"),
              emailOtpKey(input.email, "EMAIL_VERIFICATION"),
            ],
          },
          consumedAt: null,
        },
        data: { consumedAt: now },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: "CUSTOMER_PASSWORD_RESET",
          resourceType: "User",
          resourceId: userId,
          requestId,
        },
      });
    });
    return { passwordReset: true, signInRequired: true };
  }
  const tokenHash = mobileTokenHash(input.token);
  const record = await db.customerAccountToken.findUnique({ where: { tokenHash } });
  const now = new Date();
  if (!record || record.purpose !== "PASSWORD_RESET" || record.usedAt || record.expiresAt <= now)
    throw new AppError("VALIDATION_ERROR");
  const passwordHash = await hashPassword(input.password);
  await db.$transaction(async (tx) => {
    const claimed = await tx.customerAccountToken.updateMany({
      where: { id: record.id, purpose: "PASSWORD_RESET", usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (!claimed.count) throw new AppError("VALIDATION_ERROR");
    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, failedAttempts: 0, lockedUntil: null },
    });
    await tx.customerAccountToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: now },
    });
    await tx.customerSession.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: record.userId,
        action: "CUSTOMER_PASSWORD_RESET",
        resourceType: "User",
        resourceId: record.userId,
        requestId,
      },
    });
  });
  return { passwordReset: true, signInRequired: true };
}

function bearerToken(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
}

export async function currentMobilePrincipal(db: PrismaClient, request: Request) {
  const token = bearerToken(request);
  if (!token) throw new AppError("AUTHENTICATION_REQUIRED");
  const session = await db.customerSession.findUnique({
    where: { accessTokenHash: mobileTokenHash(token) },
  });
  if (!session || session.revokedAt || session.accessExpiresAt <= new Date())
    throw new AppError("AUTHENTICATION_REQUIRED");
  return principalFor(db, session.userId);
}

export async function authenticateMobileStaffToken(db: PrismaClient, token?: string) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const session = await db.customerSession.findUnique({
    where: { accessTokenHash: mobileTokenHash(token) },
    include: { user: true },
  });
  if (
    !session ||
    session.revokedAt ||
    session.accessExpiresAt <= new Date() ||
    session.user.accountType !== "STAFF" ||
    !session.user.isStaff ||
    !session.user.isActive
  )
    return null;
  return loadAccess(db, session.userId);
}
