import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { deleteAddress, saveAddress } from "@/server/modules/customer/service";
export const PATCH = withApiHandler("/api/v1/me/addresses/[id]", async (request) => {
  const db = getPrisma(),
    c = await requireCustomer(db, request);
  return apiSuccess(await saveAddress(db, c.id, resourceId(request), await readJsonBody(request)));
});
export const DELETE = withApiHandler("/api/v1/me/addresses/[id]", async (request) => {
  const db = getPrisma(),
    c = await requireCustomer(db, request);
  await deleteAddress(db, c.id, resourceId(request));
  return apiSuccess({ deleted: true });
});
