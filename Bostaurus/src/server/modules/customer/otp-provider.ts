import "server-only";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { AppError } from "@/server/api/errors";
import { getAppEnvironment } from "@/server/env";

export interface OtpProvider {
  issue(phone: string): Promise<string>;
  code(): string;
  deliver(phone: string, code: string): Promise<void>;
}

class DevelopmentOtpProvider implements OtpProvider {
  async issue() {
    return this.code();
  }
  code() {
    let environment: string;
    try {
      environment = getAppEnvironment();
    } catch {
      throw new AppError("SERVICE_UNAVAILABLE");
    }
    if (environment === "production") throw new AppError("SERVICE_UNAVAILABLE");
    const code = process.env.OTP_DEV_CODE;
    if (!/^\d{6}$/.test(code ?? "")) throw new AppError("SERVICE_UNAVAILABLE");
    return code!;
  }
  async deliver() {}
}

class HttpOtpProvider implements OtpProvider {
  async issue(phone: string) {
    const code = this.code();
    await this.deliver(phone, code);
    return code;
  }
  code() {
    return randomInt(0, 1_000_000).toString().padStart(6, "0");
  }
  async deliver(phone: string, code: string) {
    const endpoint = process.env.OTP_HTTP_ENDPOINT;
    const apiKey = process.env.OTP_HTTP_API_KEY;
    if (!endpoint || !apiKey) throw new AppError("SERVICE_UNAVAILABLE");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ phone, code, purpose: "customer_login" }),
        signal: controller.signal,
      });
      if (!response.ok) throw new AppError("SERVICE_UNAVAILABLE");
    } catch {
      throw new AppError("SERVICE_UNAVAILABLE");
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function otpProvider(): OtpProvider {
  if (process.env.OTP_DEV_BYPASS === "true") return new DevelopmentOtpProvider();
  if (process.env.OTP_PROVIDER?.toLowerCase() === "http") return new HttpOtpProvider();
  throw new AppError("SERVICE_UNAVAILABLE");
}

function otpKey() {
  const key = process.env.OTP_HASH_KEY;
  if (!key || key.length < 32) throw new AppError("SERVICE_UNAVAILABLE");
  return key;
}

export function otpVerifier(phone: string, code: string, nonce: string) {
  return createHmac("sha256", otpKey())
    .update(phone)
    .update(":")
    .update(code)
    .update(":")
    .update(nonce)
    .digest("hex");
}
export function otpNonce() {
  return randomBytes(16).toString("hex");
}
export function otpMatches(expected: string, actual: string) {
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}
