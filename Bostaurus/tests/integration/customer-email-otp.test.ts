import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import {
  registerCustomer,
  verifyCustomerEmail,
  requestCustomerPasswordReset,
  resetCustomerPassword,
  resendCustomerVerification,
  loginMobile,
  currentMobilePrincipal,
} from "@/server/auth/mobile";
import { emailOtpKey, emailOtpPolicy } from "@/server/auth/email-otp";
import { sendCustomerAccountEmail, sendCustomerEmailOtp } from "@/server/modules/customer/email";
vi.mock("@/server/modules/customer/email", () => ({
  sendCustomerAccountEmail: vi.fn(),
  sendCustomerEmailOtp: vi.fn(),
}));

const marker = `emailotp-${randomUUID()}`;
const password = "Email-test-passphrase-2026!";
const emails: string[] = [];
let db: PrismaClient;
beforeAll(() => {
  db = createMongoDbClient();
});
beforeEach(() => {
  vi.mocked(sendCustomerEmailOtp).mockReset().mockResolvedValue(undefined);
});
afterAll(async () => {
  const users = await db.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
  await db.auditLog.deleteMany({
    where: { actorUserId: { in: users.map((user) => user.id) }, requestId: marker },
  });
  await db.user.deleteMany({ where: { id: { in: users.map((user) => user.id) } } });
  await db.customerOtpChallenge.deleteMany({
    where: {
      normalizedPhone: {
        in: emails.flatMap((email) => [
          emailOtpKey(email, "EMAIL_VERIFICATION"),
          emailOtpKey(email, "PASSWORD_RESET"),
        ]),
      },
    },
  });
  await db.$disconnect();
});
const payload = (email: string) => ({
  email,
  fullName: "Email OTP test customer",
  password,
  verificationMethod: "EMAIL_OTP",
});
const nextEmail = () => {
  const email = `${marker}-${emails.length}@example.test`;
  emails.push(email);
  return email;
};
function issuedCode() {
  const calls = vi.mocked(sendCustomerEmailOtp).mock.calls;
  return calls[calls.length - 1][2];
}
const request = (accessToken: string) =>
  new Request("https://bostaurus.test/api/v1/auth/mobile/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

describe("customer email OTP flow", () => {
  it("keeps registration unauthenticated, hashes codes, preserves leading zeros, and commits failed attempts", async () => {
    const email = nextEmail();
    const result = await registerCustomer(db, payload(email), marker);
    expect(result).toEqual({
      verificationRequired: true,
      email,
      verificationEmailSent: true,
      ...emailOtpPolicy,
    });
    const code = issuedCode();
    expect(code).toMatch(/^[0-9]{6}$/);
    const challenge = await db.customerOtpChallenge.findFirstOrThrow({
      where: { normalizedPhone: emailOtpKey(email, "EMAIL_VERIFICATION") },
    });
    expect(challenge.verifierHash).not.toContain(code);
    expect(challenge.expiresAt.getTime() - challenge.createdAt.getTime()).toBeGreaterThan(599000);
    await expect(loginMobile(db, { identifier: email, password }, marker)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    const wrong = code === "000000" ? "111111" : "000000";
    await expect(verifyCustomerEmail(db, { email, otp: wrong }, marker)).rejects.toMatchObject({
      code: "EMAIL_OTP_INVALID",
    });
    expect(
      (await db.customerOtpChallenge.findUniqueOrThrow({ where: { id: challenge.id } }))
        .attemptCount,
    ).toBe(1);
    const attempts = await Promise.allSettled([
      verifyCustomerEmail(db, { email, otp: code }, marker),
      verifyCustomerEmail(db, { email, otp: code }, marker),
    ]);
    expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(attempts.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).emailVerifiedAt).not.toBeNull();
    const login = await loginMobile(
      db,
      { identifier: email, password, accountType: "CUSTOMER" },
      marker,
    );
    expect(login.principal.accountType).toBe("CUSTOMER");
    expect((await currentMobilePrincipal(db, request(login.tokens.accessToken))).email).toBe(email);
  });
  it("enforces five guesses, cooldown, expiry, latest-code-only, and purpose separation", async () => {
    const email = nextEmail();
    await registerCustomer(db, payload(email), marker);
    const first = issuedCode();
    const mailCount = vi.mocked(sendCustomerEmailOtp).mock.calls.length;
    expect(
      await resendCustomerVerification(db, { email, verificationMethod: "EMAIL_OTP" }),
    ).toEqual({ accepted: true, ...emailOtpPolicy });
    expect(vi.mocked(sendCustomerEmailOtp).mock.calls).toHaveLength(mailCount);
    const wrong = first === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++)
      await expect(verifyCustomerEmail(db, { email, otp: wrong }, marker)).rejects.toMatchObject({
        code: "EMAIL_OTP_INVALID",
      });
    await expect(verifyCustomerEmail(db, { email, otp: first }, marker)).rejects.toMatchObject({
      code: "EMAIL_OTP_INVALID",
    });
    await db.customerOtpChallenge.updateMany({
      where: { normalizedPhone: emailOtpKey(email, "EMAIL_VERIFICATION") },
      data: { createdAt: new Date(Date.now() - 61000) },
    });
    await resendCustomerVerification(db, { email, verificationMethod: "EMAIL_OTP" });
    const second = issuedCode();
    await expect(
      resetCustomerPassword(
        db,
        { email, otp: second, password: "Replacement-passphrase-2026!" },
        marker,
      ),
    ).rejects.toMatchObject({ code: "EMAIL_OTP_INVALID" });
    const latest = await db.customerOtpChallenge.findFirstOrThrow({
      where: { normalizedPhone: emailOtpKey(email, "EMAIL_VERIFICATION") },
      orderBy: { createdAt: "desc" },
    });
    await db.customerOtpChallenge.update({
      where: { id: latest.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(verifyCustomerEmail(db, { email, otp: second }, marker)).rejects.toMatchObject({
      code: "EMAIL_OTP_INVALID",
    });
  });
  it("resets only with the reset code, revokes sessions and accepts only the new password", async () => {
    const email = nextEmail();
    await registerCustomer(db, payload(email), marker);
    await verifyCustomerEmail(db, { email, otp: issuedCode() }, marker);
    const oldSession = await loginMobile(db, { identifier: email, password }, marker);
    expect(
      await requestCustomerPasswordReset(db, { email, verificationMethod: "EMAIL_OTP" }),
    ).toEqual({ accepted: true, ...emailOtpPolicy });
    const code = issuedCode();
    await expect(verifyCustomerEmail(db, { email, otp: code }, marker)).rejects.toMatchObject({
      code: "EMAIL_OTP_INVALID",
    });
    const replacement = "Changed-email-passphrase-2026!";
    expect(
      await resetCustomerPassword(db, { email, otp: code, password: replacement }, marker),
    ).toEqual({ passwordReset: true, signInRequired: true });
    await expect(
      currentMobilePrincipal(db, request(oldSession.tokens.accessToken)),
    ).rejects.toMatchObject({ code: "AUTHENTICATION_REQUIRED" });
    await expect(loginMobile(db, { identifier: email, password }, marker)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(
      (await loginMobile(db, { identifier: email, password: replacement }, marker)).principal.email,
    ).toBe(email);
    await expect(
      resetCustomerPassword(db, { email, otp: code, password: replacement }, marker),
    ).rejects.toMatchObject({ code: "EMAIL_OTP_INVALID" });
  });
  it("reports initial mail failure without losing the account or changing its password on duplicate signup", async () => {
    const email = nextEmail();
    vi.mocked(sendCustomerEmailOtp).mockRejectedValueOnce(new Error("SMTP detail"));
    expect(await registerCustomer(db, payload(email), marker)).toMatchObject({
      verificationRequired: true,
      verificationEmailSent: false,
    });
    const stored = await db.user.findUniqueOrThrow({ where: { email } });
    await expect(
      registerCustomer(
        db,
        { ...payload(email), password: "Different-test-passphrase-2026!" },
        marker,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await db.user.findUniqueOrThrow({ where: { email } })).passwordHash).toBe(
      stored.passwordHash,
    );
  });
  it("uses generic resend responses and preserves legacy link verification", async () => {
    const email = nextEmail();
    expect(
      await requestCustomerPasswordReset(db, { email, verificationMethod: "EMAIL_OTP" }),
    ).toEqual({ accepted: true, ...emailOtpPolicy });
    expect(vi.mocked(sendCustomerEmailOtp)).not.toHaveBeenCalled();
    await registerCustomer(db, { email, fullName: "Legacy customer", password }, marker);
    const calls = vi.mocked(sendCustomerAccountEmail).mock.calls;
    const token = calls[calls.length - 1][2];
    expect(await verifyCustomerEmail(db, { token }, marker)).toMatchObject({ verified: true });
  });
});
