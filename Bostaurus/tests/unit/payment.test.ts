import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RazorpayProvider, TestPaymentProvider } from "@/server/modules/payment/provider";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("payment provider signatures", () => {
  it("verifies Razorpay checkout identifiers with the server secret", () => {
    const provider = new RazorpayProvider("rzp_test_public", "server-secret");
    const signature = createHmac("sha256", "server-secret")
      .update("order_123|pay_456")
      .digest("hex");
    expect(provider.verifyCheckout("order_123", "pay_456", signature)).toBe(true);
    expect(provider.verifyCheckout("order_123", "pay_other", signature)).toBe(false);
    expect(provider.verifyCheckout("order_123", "pay_456", "0".repeat(64))).toBe(false);
  });

  it("initializes production checkout with only the Razorpay API key pair", async () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PAYMENT_PROVIDER", "razorpay");
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_public");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "server-secret");
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", undefined);
    vi.resetModules();
    const { paymentProvider } = await import("@/server/modules/payment/provider");
    const provider = paymentProvider();
    expect(provider.kind).toBe("RAZORPAY");
    expect(provider.publicKey).toBe("rzp_test_public");
    const signature = createHmac("sha256", "server-secret")
      .update("order_123|pay_456")
      .digest("hex");
    expect(provider.verifyCheckout("order_123", "pay_456", signature)).toBe(true);
  });

  it.each([undefined, "", "   "])(
    "rejects all webhook signatures when the optional webhook secret is %j",
    (webhookSecret) => {
      const provider = new RazorpayProvider("rzp_test_public", "server-secret", webhookSecret);
      const raw = Buffer.from('{"event":"payment.captured"}');
      const signature = createHmac("sha256", "server-secret").update(raw).digest("hex");
      expect(provider.verifyWebhook(raw, signature)).toBe(false);
      expect(provider.verifyWebhook(raw, "")).toBe(false);
    },
  );

  it("verifies exact raw webhook bytes, not a reserialized payload", () => {
    const provider = new RazorpayProvider("rzp_test_public", "server-secret", "webhook-secret");
    const raw = Buffer.from('{"event":"payment.captured", "id":"evt_1"}');
    const signature = createHmac("sha256", "webhook-secret").update(raw).digest("hex");
    expect(provider.verifyWebhook(raw, signature)).toBe(true);
    expect(
      provider.verifyWebhook(Buffer.from('{"event":"payment.captured","id":"evt_1"}'), signature),
    ).toBe(false);
  });

  it("keeps test checkout results inside the explicit test adapter", async () => {
    const provider = new TestPaymentProvider("development-secret-32-characters-long");
    const order = await provider.createOrder({
      amountMinor: 12345,
      currency: "INR",
      receipt: "test",
    });
    const result = provider.capture(order.id);
    expect(provider.verifyCheckout(order.id, result.id, result.signature)).toBe(true);
    expect((await provider.fetchPayment(result.id)).status).toBe("captured");
  });
});
