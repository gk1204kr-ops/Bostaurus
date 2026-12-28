import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig, { securityHeaders } from "../../next.config";
import { validateProductionEnvironment } from "@/server/config";
import { withApiHandler } from "@/server/api/handler";
import { isInvalidPushToken } from "@/server/modules/notification/push";

afterEach(() => vi.restoreAllMocks());

describe("Phase 12 release security", () => {
  it("rejects incomplete production configuration without echoing secrets", () => {
    expect(() =>
      validateProductionEnvironment({ APP_ENV: "production", OTP_DEV_BYPASS: "true" }),
    ).toThrow("OTP development bypass is forbidden in production");
    expect(() => validateProductionEnvironment({ APP_ENV: "production" })).toThrow("MONGODB_URI");
    const base = {
      APP_ENV: "production",
      MONGODB_URI: "mongodb+srv://user:pass@cluster.example.net/bostaurus",
      OTP_HASH_KEY: "x".repeat(32),
      OTP_PROVIDER: "http",
      OTP_HTTP_ENDPOINT: "https://otp.example.test/send",
      OTP_HTTP_API_KEY: "x".repeat(16),
      PAYMENT_PROVIDER: "razorpay",
      RAZORPAY_KEY_ID: "key_test_safe",
      RAZORPAY_KEY_SECRET: "x".repeat(16),
      REPORT_STORAGE_PROVIDER: "s3",
      REPORT_S3_BUCKET: "private-reports",
      REPORT_S3_REGION: "ap-south-1",
    };
    expect(() => validateProductionEnvironment(base)).not.toThrow();
    expect(() =>
      validateProductionEnvironment({ ...base, PUSH_NOTIFICATIONS_ENABLED: "true" }),
    ).toThrow("Firebase application credentials");
  });

  it("sets browser hardening headers and only enables HSTS in production config", async () => {
    const rules = await nextConfig.headers!();
    const headers = Object.fromEntries(
      rules[0].headers.map((header) => [header.key, header.value]),
    );
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Strict-Transport-Security"]).toBeUndefined();
    expect(
      Object.fromEntries(securityHeaders(true).map((header) => [header.key, header.value])),
    ).toHaveProperty("Strict-Transport-Security");
  });

  it("allows React debugging eval only in development, never in production", () => {
    const csp = (production: boolean, development: boolean) =>
      securityHeaders(production, development).find(
        (header) => header.key === "Content-Security-Policy",
      )!.value;
    expect(csp(false, true)).toContain("'unsafe-eval'");
    expect(csp(false, false)).not.toContain("'unsafe-eval'");
    expect(csp(true, false)).not.toContain("'unsafe-eval'");
    expect(csp(true, true)).not.toContain("'unsafe-eval'");
  });

  it("does not write raw unexpected error messages to logs", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const route = withApiHandler("/safe", async () => {
      throw new Error("database-password-secret");
    });
    const response = await route(new Request("https://lab.test/safe"));
    expect(response.status).toBe(500);
    expect(error.mock.calls.flat().join(" ")).not.toContain("database-password-secret");
  });

  it("classifies FCM invalid-token responses for device cleanup", () => {
    expect(isInvalidPushToken("messaging/registration-token-not-registered")).toBe(true);
    expect(isInvalidPushToken("messaging/internal-error")).toBe(false);
  });
});
