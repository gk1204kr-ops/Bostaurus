import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";
import { otpMatches, otpNonce, otpVerifier } from "@/server/modules/customer/otp-provider";
import { sendCustomerEmailOtp } from "@/server/modules/customer/email";

export type EmailOtpPurpose = "EMAIL_VERIFICATION" | "PASSWORD_RESET";
export const emailOtpPolicy = {
  verificationMethod: "EMAIL_OTP",
  otpExpiresInSeconds: 600,
  resendAfterSeconds: 60,
} as const;
// Reuse the existing challenge store, with a namespace that cannot match an E.164 phone.
// Hash-only storage, expiry and attempt counters are already available; no migration is needed.
export const emailOtpKey = (email: string, purpose: EmailOtpPurpose) => `email:${purpose}:${email}`;
export const emailOtpLock = (tx: Prisma.TransactionClient, email: string) =>
  tx.$lock(`customer-email-otp:${email}`);

export async function limitEmailAccountRequest(
  db: PrismaClient,
  request: Request,
  raw: unknown,
  namespace: string,
  verifying = false,
) {
  const email = parseInput(
    z.object({ email: z.string().trim().toLowerCase().email().max(254) }),
    raw,
  ).email;
  await enforceRateLimit(db, `${namespace}:ip`, requestIdentity(request), verifying ? 30 : 5, 900);
  await enforceRateLimit(db, `${namespace}:email`, email, verifying ? 15 : 5, 900);
}

export async function issueEmailOtp(
  tx: Prisma.TransactionClient,
  email: string,
  purpose: EmailOtpPurpose,
) {
  await emailOtpLock(tx, email);
  const key = emailOtpKey(email, purpose);
  const now = new Date();
  const latest = await tx.customerOtpChallenge.findFirst({
    where: { normalizedPhone: key },
    orderBy: { createdAt: "desc" },
  });
  if (latest && latest.createdAt.getTime() > now.getTime() - 60000) return null;
  const code = randomInt(0, 1000000).toString().padStart(6, "0");
  const nonce = otpNonce();
  await tx.customerOtpChallenge.updateMany({
    where: { normalizedPhone: key, consumedAt: null },
    data: { consumedAt: now },
  });
  const challenge = await tx.customerOtpChallenge.create({
    data: {
      normalizedPhone: key,
      nonce,
      verifierHash: otpVerifier(key, code, nonce),
      expiresAt: new Date(now.getTime() + 600000),
    },
  });
  return { id: challenge.id, code };
}

export async function deliverEmailOtp(
  db: PrismaClient,
  email: string,
  purpose: EmailOtpPurpose,
  issued: Awaited<ReturnType<typeof issueEmailOtp>>,
) {
  if (!issued) return false;
  try {
    await sendCustomerEmailOtp(
      email,
      purpose === "EMAIL_VERIFICATION" ? "verify" : "reset",
      issued.code,
    );
    return true;
  } catch {
    await db.customerOtpChallenge.updateMany({
      where: { id: issued.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    console.error(JSON.stringify({ event: "customer.email_otp.delivery_failed", purpose }));
    return false;
  }
}

export async function requestEmailOtp(db: PrismaClient, email: string, purpose: EmailOtpPurpose) {
  const issued = await db.$transaction(
    async (tx) => {
      await emailOtpLock(tx, email);
      const user = await tx.user.findUnique({ where: { email } });
      if (
        !user?.isActive ||
        user.isStaff ||
        user.accountType !== "CUSTOMER" ||
        (purpose === "EMAIL_VERIFICATION" ? !!user.emailVerifiedAt : !user.passwordHash)
      )
        return null;
      return issueEmailOtp(tx, email, purpose);
    },
    { maxWait: 30000, timeout: 30000 },
  );
  await deliverEmailOtp(db, email, purpose, issued);
  return { accepted: true, ...emailOtpPolicy };
}

export async function consumeEmailOtp(
  db: PrismaClient,
  email: string,
  otp: string,
  purpose: EmailOtpPurpose,
  work: (tx: Prisma.TransactionClient, userId: string) => Promise<void>,
) {
  const valid = await db.$transaction(
    async (tx) => {
      await emailOtpLock(tx, email);
      const user = await tx.user.findUnique({ where: { email } });
      const key = emailOtpKey(email, purpose);
      const challenge = await tx.customerOtpChallenge.findFirst({
        where: { normalizedPhone: key },
        orderBy: { createdAt: "desc" },
      });
      const now = new Date();
      if (
        !user?.isActive ||
        user.isStaff ||
        user.accountType !== "CUSTOMER" ||
        !challenge ||
        challenge.consumedAt ||
        challenge.expiresAt <= now ||
        challenge.attemptCount >= 5
      )
        return false;
      if (!otpMatches(challenge.verifierHash, otpVerifier(key, otp, challenge.nonce))) {
        await tx.customerOtpChallenge.update({
          where: { id: challenge.id },
          data: {
            attemptCount: { increment: 1 },
            ...(challenge.attemptCount >= 4 ? { consumedAt: now } : {}),
          },
        });
        return false; // Commit failed attempts before returning the public validation error.
      }
      await tx.customerOtpChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: now },
      });
      await work(tx, user.id);
      return true;
    },
    { maxWait: 30000, timeout: 30000 },
  );
  if (!valid) throw new AppError("EMAIL_OTP_INVALID");
}
