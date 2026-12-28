import { withApiHandler } from "@/server/api/handler";
import { AppError } from "@/server/api/errors";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { RazorpayProvider } from "@/server/modules/payment/provider";
import { handlePaymentWebhook } from "@/server/modules/payment/service";
import { emitBusinessNotificationSafely } from "@/server/modules/notification/service";

async function rawBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("VALIDATION_ERROR");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 262144) {
      await reader.cancel();
      throw new AppError("VALIDATION_ERROR");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export const POST = withApiHandler(
  "/api/v1/webhooks/payments/razorpay",
  async (request, requestId) => {
    const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET } = process.env;
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET || !RAZORPAY_WEBHOOK_SECRET)
      throw new AppError("SERVICE_UNAVAILABLE");
    const provider = new RazorpayProvider(
      RAZORPAY_KEY_ID,
      RAZORPAY_KEY_SECRET,
      RAZORPAY_WEBHOOK_SECRET,
    );
    const db = getPrisma();
    const result = await handlePaymentWebhook(
      db,
      await rawBody(request),
      request.headers.get("x-razorpay-signature") ?? "",
      request.headers.get("x-razorpay-event-id") ?? "",
      requestId,
      provider,
    );
    if ("notification" in result && result.notification)
      await emitBusinessNotificationSafely(db, {
        type: "PAYMENT_CONFIRMED",
        ...result.notification,
      });
    const response = "notification" in result ? { accepted: result.accepted } : result;
    return apiSuccess(response);
  },
);
