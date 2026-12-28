import { withApiHandler } from "@/server/api/handler";
import { readJsonBody } from "@/server/api/body";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { createPaymentOrder, listCustomerPayments } from "@/server/modules/payment/service";
import { enforceRateLimit } from "@/server/security/rate-limit";

export const GET = withApiHandler("/api/v1/bookings/[id]/payments", async (request) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  return apiSuccess(await listCustomerPayments(db, customer.id, resourceId(request, 1)));
});

export const POST = withApiHandler("/api/v1/bookings/[id]/payments", async (request, requestId) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  await enforceRateLimit(db, "payment-create", customer.id, 10, 10 * 60);
  return apiSuccess(
    await createPaymentOrder(
      db,
      customer.id,
      resourceId(request, 1),
      await readJsonBody(request),
      request.headers.get("idempotency-key"),
      requestId,
    ),
    { status: 201 },
  );
});
