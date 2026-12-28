import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { setDefaultAddress } from "@/server/modules/customer/service";
export const POST = withApiHandler("/api/v1/me/addresses/[id]/default", async (request) => {
  const db = getPrisma(),
    c = await requireCustomer(db, request);
  return apiSuccess(await setDefaultAddress(db, c.id, resourceId(request, 1)));
});
