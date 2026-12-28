import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { getCustomerBooking } from "@/server/modules/booking/service";

export const GET = withApiHandler("/api/v1/bookings/[id]", async (request) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  return apiSuccess(await getCustomerBooking(db, customer.id, resourceId(request)));
});
