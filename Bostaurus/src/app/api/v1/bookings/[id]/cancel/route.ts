import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { cancelCustomerBooking } from "@/server/modules/booking/service";

export const POST = withApiHandler("/api/v1/bookings/[id]/cancel", async (request, requestId) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  return apiSuccess(
    await cancelCustomerBooking(db, customer.id, resourceId(request, 1), requestId),
  );
});
