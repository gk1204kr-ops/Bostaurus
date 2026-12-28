import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PaymentProviderKind } from "@/server/db/types";
import { AppError } from "@/server/api/errors";

const orderResponse = z.object({
  id: z.string().min(1),
  amount: z.number().int(),
  currency: z.string(),
});
const paymentResponse = z.object({
  id: z.string().min(1),
  order_id: z.string().min(1),
  amount: z.number().int(),
  currency: z.string(),
  status: z.string(),
});

export type ProviderPayment = {
  id: string;
  orderId: string;
  amountMinor: number;
  currency: string;
  status: string;
};

export interface PaymentProvider {
  readonly kind: PaymentProviderKind;
  readonly publicKey: string;
  createOrder(input: { amountMinor: number; currency: string; receipt: string }): Promise<{
    id: string;
    amountMinor: number;
    currency: string;
  }>;
  fetchPayment(id: string): Promise<ProviderPayment>;
  verifyCheckout(orderId: string, paymentId: string, signature: string): boolean;
  verifyWebhook(raw: Uint8Array, signature: string): boolean;
}

function matchesHex(expected: string, actual: string) {
  if (!/^[a-fA-F0-9]{64}$/.test(actual)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}

function hmac(secret: string, value: string | Uint8Array) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

export class RazorpayProvider implements PaymentProvider {
  readonly kind = "RAZORPAY" as const;
  readonly publicKey: string;
  constructor(
    keyId: string,
    private readonly keySecret: string,
    private readonly webhookSecret?: string,
  ) {
    if (!keyId || !keySecret) throw new AppError("SERVICE_UNAVAILABLE");
    this.publicKey = keyId;
  }

  private async api(path: string, init?: RequestInit) {
    try {
      const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
        ...init,
        headers: {
          authorization: `Basic ${Buffer.from(`${this.publicKey}:${this.keySecret}`).toString("base64")}`,
          "content-type": "application/json",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new AppError("PAYMENT_PROVIDER_UNAVAILABLE");
      return (await response.json()) as unknown;
    } catch {
      throw new AppError("PAYMENT_PROVIDER_UNAVAILABLE");
    }
  }

  async createOrder(input: { amountMinor: number; currency: string; receipt: string }) {
    const parsed = orderResponse.safeParse(
      await this.api("orders", {
        method: "POST",
        body: JSON.stringify({
          amount: input.amountMinor,
          currency: input.currency,
          receipt: input.receipt,
        }),
      }),
    );
    if (!parsed.success) throw new AppError("PAYMENT_PROVIDER_UNAVAILABLE");
    const data = parsed.data;
    return { id: data.id, amountMinor: data.amount, currency: data.currency };
  }

  async fetchPayment(id: string): Promise<ProviderPayment> {
    if (!/^pay_[A-Za-z0-9]+$/.test(id)) throw new AppError("PAYMENT_INVALID_RESULT");
    const parsed = paymentResponse.safeParse(await this.api(`payments/${encodeURIComponent(id)}`));
    if (!parsed.success) throw new AppError("PAYMENT_PROVIDER_UNAVAILABLE");
    const data = parsed.data;
    return {
      id: data.id,
      orderId: data.order_id,
      amountMinor: data.amount,
      currency: data.currency,
      status: data.status,
    };
  }

  verifyCheckout(orderId: string, paymentId: string, signature: string) {
    return matchesHex(hmac(this.keySecret, `${orderId}|${paymentId}`), signature);
  }

  verifyWebhook(raw: Uint8Array, signature: string) {
    if (!this.webhookSecret?.trim()) return false;
    return matchesHex(hmac(this.webhookSecret, raw), signature);
  }
}

// Explicit non-production adapter used by integration tests. It cannot be chosen in production.
export class TestPaymentProvider implements PaymentProvider {
  readonly kind = "TEST" as const;
  readonly publicKey = "test-provider";
  private readonly orders = new Map<string, { amountMinor: number; currency: string }>();
  private readonly payments = new Map<string, ProviderPayment>();
  constructor(private readonly secret: string) {
    if (secret.length < 32) throw new Error("Test provider secret is too short");
  }

  async createOrder(input: { amountMinor: number; currency: string; receipt: string }) {
    const id = `test_order_${randomUUID()}`;
    this.orders.set(id, { amountMinor: input.amountMinor, currency: input.currency });
    return { id, amountMinor: input.amountMinor, currency: input.currency };
  }

  capture(orderId: string) {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("Unknown test order");
    const id = `test_pay_${randomUUID()}`;
    this.payments.set(id, {
      id,
      orderId,
      amountMinor: order.amountMinor,
      currency: order.currency,
      status: "captured",
    });
    return { id, signature: hmac(this.secret, `${orderId}|${id}`) };
  }

  fail(orderId: string) {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("Unknown test order");
    const id = `test_pay_${randomUUID()}`;
    this.payments.set(id, {
      id,
      orderId,
      amountMinor: order.amountMinor,
      currency: order.currency,
      status: "failed",
    });
    return id;
  }

  setPayment(payment: ProviderPayment) {
    this.payments.set(payment.id, payment);
  }

  async fetchPayment(id: string) {
    const payment = this.payments.get(id);
    if (!payment) throw new AppError("PAYMENT_INVALID_RESULT");
    return payment;
  }

  verifyCheckout(orderId: string, paymentId: string, signature: string) {
    return matchesHex(hmac(this.secret, `${orderId}|${paymentId}`), signature);
  }

  signWebhook(raw: Uint8Array) {
    return hmac(this.secret, raw);
  }

  verifyWebhook(raw: Uint8Array, signature: string) {
    return matchesHex(this.signWebhook(raw), signature);
  }
}

let cachedProvider: PaymentProvider | undefined;
export function paymentProvider(): PaymentProvider {
  if (
    cachedProvider?.kind === "TEST" &&
    (process.env.APP_ENV === "production" || process.env.NODE_ENV === "production")
  )
    throw new AppError("SERVICE_UNAVAILABLE");
  if (cachedProvider) return cachedProvider;
  if (process.env.PAYMENT_PROVIDER === "test") {
    if (process.env.APP_ENV === "production" || process.env.NODE_ENV === "production")
      throw new AppError("SERVICE_UNAVAILABLE");
    const secret = process.env.PAYMENT_TEST_SECRET;
    if (!secret) throw new AppError("SERVICE_UNAVAILABLE");
    cachedProvider = new TestPaymentProvider(secret);
    return cachedProvider;
  }
  const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET } = process.env;
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) throw new AppError("SERVICE_UNAVAILABLE");
  cachedProvider = new RazorpayProvider(
    RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET,
  );
  return cachedProvider;
}
