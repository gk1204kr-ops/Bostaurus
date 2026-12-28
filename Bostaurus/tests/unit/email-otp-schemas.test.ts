import { describe, expect, it } from "vitest";
import {
  customerEmailVerificationSchema,
  customerPasswordRecoverySchema,
  customerRegistrationSchema,
} from "@/server/modules/customer/schemas";

describe("customer email code contracts", () => {
  it("preserves leading zeroes and normalizes the email", () => {
    expect(
      customerEmailVerificationSchema.parse({ email: " Owner@Example.com ", otp: "012345" }),
    ).toEqual({ email: "owner@example.com", otp: "012345" });
  });
  it.each([123456, "12345", "1234567", "12a456", null])(
    "rejects a malformed code without accepting numeric conversion",
    (otp) => {
      expect(
        customerEmailVerificationSchema.safeParse({ email: "owner@example.com", otp }).success,
      ).toBe(false);
    },
  );
  it("rejects mixed link/code fields and injected staff privileges", () => {
    expect(
      customerEmailVerificationSchema.safeParse({
        email: "owner@example.com",
        otp: "012345",
        token: "x".repeat(43),
      }).success,
    ).toBe(false);
    expect(
      customerRegistrationSchema.safeParse({
        fullName: "Owner",
        email: "owner@example.com",
        password: "Owner-passphrase-2026!",
        verificationMethod: "EMAIL_OTP",
        roles: ["SUPER_ADMIN"],
      }).success,
    ).toBe(false);
  });
  it("keeps legacy links compatible and checks new-password strength", () => {
    expect(customerEmailVerificationSchema.parse({ token: "x".repeat(43) })).toEqual({
      token: "x".repeat(43),
    });
    expect(
      customerPasswordRecoverySchema.safeParse({
        email: "owner@example.com",
        otp: "012345",
        password: "weak",
      }).success,
    ).toBe(false);
    expect(
      customerPasswordRecoverySchema.safeParse({
        email: "owner@example.com",
        otp: "012345",
        password: "Owner-passphrase-2026!",
        confirmPassword: "Owner-passphrase-2026!",
      }).success,
    ).toBe(false);
  });
});
