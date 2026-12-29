import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { authorize } from "@/server/authorization/policy";
import { loadAccess } from "@/server/auth/access";
import { createCustomerSession } from "@/server/auth/customer";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  addressSchema,
  addressUpdateSchema,
  customerPasswordChangeSchema,
  normalizePhone,
  otpRequestSchema,
  otpVerifySchema,
  profileSchema,
  serviceAreaSchema,
} from "./schemas";
import { otpMatches, otpNonce, otpProvider, otpVerifier } from "./otp-provider";
import { profilePhotoUrl } from "./profile-photo";

const otpLifetimeMs = 5 * 60 * 1000,
  maxAttempts = 5,
  cooldownMs = 60 * 1000;
export async function requestOtp(db: PrismaClient, raw: unknown) {
  const phone = normalizePhone(parseInput(otpRequestSchema, raw).phone),
    now = new Date(),
    provider = otpProvider();
  const code = provider.code();
  const nonce = otpNonce();
  const challengeId = await db.$transaction(
    async (tx) => {
      await tx.$lock(`customer-phone:${phone}`);
      const latest = await tx.customerOtpChallenge.findFirst({
        where: { normalizedPhone: phone },
        orderBy: { createdAt: "desc" },
      });
      if (latest && now.getTime() - latest.createdAt.getTime() < cooldownMs)
        throw new AppError("RATE_LIMITED");
      await tx.customerOtpChallenge.updateMany({
        where: { normalizedPhone: phone, consumedAt: null },
        data: { consumedAt: now },
      });
      const challenge = await tx.customerOtpChallenge.create({
        data: {
          normalizedPhone: phone,
          verifierHash: otpVerifier(phone, code, nonce),
          nonce,
          expiresAt: new Date(now.getTime() + otpLifetimeMs),
        },
      });
      return challenge.id;
    },
    { maxWait: 30000, timeout: 30000 },
  );
  try {
    await provider.deliver(phone, code);
  } catch {
    await db.customerOtpChallenge.updateMany({
      where: { id: challengeId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    throw new AppError("SERVICE_UNAVAILABLE");
  }
  return { accepted: true, expiresInSeconds: otpLifetimeMs / 1000 };
}
export async function verifyOtp(db: PrismaClient, raw: unknown) {
  const input = parseInput(otpVerifySchema, raw),
    phone = normalizePhone(input.phone),
    now = new Date();
  return db
    .$transaction(
      async (tx) => {
        await tx.$lock(`customer-phone:${phone}`);
        const challenge = await tx.customerOtpChallenge.findFirst({
          where: { normalizedPhone: phone, consumedAt: null },
          orderBy: { createdAt: "desc" },
        });
        if (!challenge || challenge.expiresAt <= now || challenge.attemptCount >= maxAttempts)
          throw new AppError("INVALID_CREDENTIALS");
        if (!otpMatches(challenge.verifierHash, otpVerifier(phone, input.code, challenge.nonce))) {
          await tx.customerOtpChallenge.update({
            where: { id: challenge.id },
            data: { attemptCount: { increment: 1 } },
          });
          return null;
        }
        await tx.customerOtpChallenge.update({
          where: { id: challenge.id },
          data: { consumedAt: now },
        });
        const user = await tx.user.upsert({
          where: { phone },
          create: {
            phone,
            name: "Customer",
            isStaff: false,
            accountType: "CUSTOMER",
            customerProfile: { create: { fullName: "Customer" } },
          },
          update: {},
        });
        if (user.accountType !== "CUSTOMER" || user.isStaff || !user.isActive)
          throw new AppError("FORBIDDEN");
        return {
          customer: await customerDto(tx, user.id),
          tokens: await createCustomerSession(tx, user.id),
        };
      },
      { maxWait: 30000, timeout: 30000 },
    )
    .then((result) => {
      if (!result) throw new AppError("INVALID_CREDENTIALS");
      return result;
    });
}
export async function customerDto(db: PrismaClient | Prisma.TransactionClient, userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { customerProfile: true },
  });
  if (!user?.customerProfile || user.accountType !== "CUSTOMER")
    throw new AppError("AUTHENTICATION_REQUIRED");
  return {
    id: user.id,
    loginId: user.loginId,
    phone: user.phone,
    alternatePhone: user.customerProfile.alternatePhone ?? null,
    companyName: user.customerProfile.companyName ?? null,
    customerType: user.customerProfile.customerType ?? null,
    fullName: user.customerProfile.fullName,
    email: user.customerProfile.email,
    isEmailVerified: Boolean(user.emailVerifiedAt),
    photoUrl: profilePhotoUrl(user.id, user.customerProfile.updatedAt),
  };
}
export const getProfile = customerDto;
export async function updateProfile(db: PrismaClient, userId: string, raw: unknown) {
  const input = parseInput(profileSchema, raw);
  const nextPhone = input.phone === undefined ? undefined : input.phone ? normalizePhone(input.phone) : null;
  const nextAltPhone =
    input.alternatePhone === undefined
      ? undefined
      : input.alternatePhone
        ? normalizePhone(input.alternatePhone)
        : null;
  try {
    await db.$transaction(
      async (tx) => {
        const existingUser = await tx.user.findUnique({
          where: { id: userId },
          include: { customerProfile: true },
        });
        if (!existingUser || !existingUser.customerProfile) {
          throw new AppError("AUTHENTICATION_REQUIRED");
        }
        // Protect verified login email identity from unverified modification.
        const currentLoginEmail = existingUser.email?.trim().toLowerCase() ?? null;
        const requestedEmail = input.email === undefined ? undefined : input.email;
        if (
          existingUser.emailVerifiedAt &&
          currentLoginEmail &&
          requestedEmail !== undefined &&
          requestedEmail !== currentLoginEmail
        ) {
          throw new AppError("VALIDATION_ERROR", {
            email: ["Verified login email cannot be changed silently from profile settings."],
          });
        }
        const profileData: Record<string, unknown> = {
          fullName: input.fullName,
          ...(requestedEmail !== undefined ? { email: requestedEmail } : {}),
          ...(nextAltPhone !== undefined ? { alternatePhone: nextAltPhone } : {}),
          ...(input.companyName !== undefined
            ? { companyName: input.companyName?.trim() || null }
            : {}),
          ...(input.customerType !== undefined ? { customerType: input.customerType } : {}),
        };
        await tx.customerProfile.update({ where: { userId }, data: profileData });
        const userData: Record<string, unknown> = {
          name: input.fullName,
          ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
          ...(!existingUser.emailVerifiedAt && requestedEmail !== undefined
            ? { email: requestedEmail }
            : {}),
        };
        await tx.user.update({ where: { id: userId }, data: userData });
      },
      { maxWait: 30000, timeout: 30000 },
    );
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
      throw new AppError("CONFLICT", {
        phone: ["This phone number or email is already associated with another account."],
      });
    throw error;
  }
  return customerDto(db, userId);
}
export async function changeCustomerPassword(db: PrismaClient, userId: string, raw: unknown) {
  const input = parseInput(customerPasswordChangeSchema, raw);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.accountType !== "CUSTOMER" || !user.isActive) {
    throw new AppError("AUTHENTICATION_REQUIRED");
  }
  if (!user.passwordHash) {
    throw new AppError("VALIDATION_ERROR", {
      currentPassword: ["Password login is not enabled for this account. Use OTP or reset password."],
    });
  }
  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) {
    throw new AppError("INVALID_CREDENTIALS", {
      currentPassword: ["Current password is incorrect."],
    });
  }
  const nextHash = await hashPassword(input.newPassword);
  await db.user.update({ where: { id: userId }, data: { passwordHash: nextHash } });
  return { updated: true };
}
const addressSelect = {
  id: true,
  label: true,
  addressType: true,
  recipientName: true,
  phone: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  district: true,
  state: true,
  postalCode: true,
  country: true,
  landmark: true,
  pickupInstructions: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
} as const;
export async function listAddresses(db: PrismaClient, userId: string) {
  return db.address.findMany({
    where: { userId, isActive: true },
    select: addressSelect,
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
}
export async function saveAddress(
  db: PrismaClient,
  userId: string,
  id: string | undefined,
  raw: unknown,
) {
  const update = id ? parseInput(addressUpdateSchema, raw) : null;
  const create = id ? null : parseInput(addressSchema, raw);
  if (update?.phone) update.phone = normalizePhone(update.phone);
  if (create?.phone) create.phone = normalizePhone(create.phone);
  return db.$transaction(
    async (tx) => {
      await tx.$lock(`customer-user:${userId}`);
      if (id && !(await tx.address.findFirst({ where: { id, userId, isActive: true } })))
        throw new AppError("NOT_FOUND");
      const first = !id && !(await tx.address.count({ where: { userId, isActive: true } }));
      if (update?.isDefault || create?.isDefault || first)
        await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return id
        ? tx.address.update({ where: { id }, data: update!, select: addressSelect })
        : tx.address.create({
            data: { ...create!, userId, isDefault: create!.isDefault || first },
            select: addressSelect,
          });
    },
    { maxWait: 30000, timeout: 30000 },
  );
}
export async function deleteAddress(db: PrismaClient, userId: string, id: string) {
  await db.$transaction(
    async (tx) => {
      await tx.$lock(`customer-user:${userId}`);
      const address = await tx.address.findFirst({ where: { id, userId, isActive: true } });
      if (!address) throw new AppError("NOT_FOUND");
      await tx.address.update({
        where: { id },
        data: { isActive: false, isDefault: false },
      });
      if (address.isDefault) {
        const next = await tx.address.findFirst({
          where: { userId, isActive: true },
          orderBy: { createdAt: "asc" },
        });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    },
    { maxWait: 30000, timeout: 30000 },
  );
}
export async function setDefaultAddress(db: PrismaClient, userId: string, id: string) {
  return db.$transaction(
    async (tx) => {
      await tx.$lock(`customer-user:${userId}`);
      const found = await tx.address.findFirst({ where: { id, userId, isActive: true } });
      if (!found) throw new AppError("NOT_FOUND");
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return tx.address.update({ where: { id }, data: { isDefault: true }, select: addressSelect });
    },
    { maxWait: 30000, timeout: 30000 },
  );
}
export async function serviceability(db: PrismaClient, postalCode: string) {
  if (!/^\d{6}$/.test(postalCode)) throw new AppError("VALIDATION_ERROR");
  const area = await db.zoneServiceArea.findFirst({
    where: { postalCode, isActive: true, zone: { isActive: true } },
    include: { zone: { select: { code: true, name: true } } },
  });
  return area
    ? {
        serviceable: true,
        zone: area.zone,
        logistics: {
          customerArrangedCourier: area.customerArrangedCourierAvailable,
          bostaurusPickup: area.bostaurusPickupAvailable,
        },
      }
    : { serviceable: false };
}
export async function listServiceAreas(db: PrismaClient, actorId: string) {
  const actor = await loadAccess(db, actorId);
  authorize(actor, "SERVICEABILITY:VIEW");
  return db.zoneServiceArea.findMany({
    where: actor!.globalZoneAccess
      ? {}
      : { zoneId: { in: actor!.zones.filter((zone) => zone.isActive).map((zone) => zone.id) } },
    include: { zone: { select: { code: true, name: true } } },
    orderBy: { postalCode: "asc" },
  });
}
export async function saveServiceArea(
  db: PrismaClient,
  actorId: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  authorize(await loadAccess(db, actorId), "SERVICEABILITY:MANAGE");
  const data = parseInput(serviceAreaSchema, raw);
  try {
    return await db.$transaction(
      async (tx) => {
        authorize(await loadAccess(tx, actorId), "SERVICEABILITY:MANAGE");
        if (!(await tx.zone.findUnique({ where: { id: data.zoneId } })))
          throw new AppError("VALIDATION_ERROR");
        const value = id
          ? await tx.zoneServiceArea.update({ where: { id }, data })
          : await tx.zoneServiceArea.create({ data });
        await tx.auditLog.create({
          data: {
            actorUserId: actorId,
            action: id ? "SERVICE_AREA_UPDATED" : "SERVICE_AREA_CREATED",
            resourceType: "ZoneServiceArea",
            resourceId: value.id,
            zoneId: value.zoneId,
            requestId,
          },
        });
        return value;
      },
      { maxWait: 30000, timeout: 30000 },
    );
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
      throw new AppError("CONFLICT");
    throw error;
  }
}
