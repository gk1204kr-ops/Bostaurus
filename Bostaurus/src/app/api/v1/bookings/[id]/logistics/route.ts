import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { getCustomerLogistics } from "@/server/modules/logistics/service";

export const GET = withApiHandler("/api/v1/bookings/[id]/logistics", async (request) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  return apiSuccess(await getCustomerLogistics(db, customer.id, resourceId(request, 1)));
});
