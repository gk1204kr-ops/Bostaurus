import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizePhone } from "@/server/modules/customer/schemas";
import { otpProvider } from "@/server/modules/customer/otp-provider";

afterEach(() => vi.unstubAllEnvs());
describe("customer identity input", () => {
  it("normalizes equivalent Indian phone formats", () => {
    expect(normalizePhone("98765 43210")).toBe("+919876543210");
    expect(normalizePhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizePhone("09876543210")).toBe("+919876543210");
    expect(normalizePhone("919876543210")).toBe("+919876543210");
    expect(() => normalizePhone("123")).toThrow();
  });
  it("rejects development OTP bypass in production", async () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("OTP_DEV_BYPASS", "true");
    vi.stubEnv("OTP_DEV_CODE", "123456");
    expect(() => otpProvider()).not.toThrow();
    await expect(otpProvider().issue("+919876543210")).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
  });
  it("allows an explicit development environment on a production host", async () => {
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("OTP_DEV_BYPASS", "true");
    vi.stubEnv("OTP_DEV_CODE", "123456");
    await expect(otpProvider().issue("+919876543210")).resolves.toBe("123456");
  });
});
