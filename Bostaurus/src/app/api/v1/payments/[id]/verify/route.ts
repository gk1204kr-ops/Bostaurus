import { withApiHandler } from "@/server/api/handler";
import { readJsonBody } from "@/server/api/body";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { verifyCustomerPayment } from "@/server/modules/payment/service";
import { emitBusinessNotificationSafely } from "@/server/modules/notification/service";
import { enforceRateLimit } from "@/server/security/rate-limit";

export const POST = withApiHandler("/api/v1/payments/[id]/verify", async (request, requestId) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  await enforceRateLimit(db, "payment-verify", customer.id, 20, 10 * 60);
  const payment = await verifyCustomerPayment(
    db,
    customer.id,
    resourceId(request, 1),
    await readJsonBody(request),
    requestId,
  );
  if (payment.status === "PAID")
    await emitBusinessNotificationSafely(db, {
      type: "PAYMENT_CONFIRMED",
      recipientUserId: customer.id,
      bookingId: payment.bookingId,
      paymentId: payment.id,
    });
  return apiSuccess(payment);
});
