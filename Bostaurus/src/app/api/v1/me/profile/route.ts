import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { getProfile, updateProfile } from "@/server/modules/customer/service";
export const GET = withApiHandler("/api/v1/me/profile", async (request) => {
  const db = getPrisma(),
    customer = await requireCustomer(db, request);
  return apiSuccess(await getProfile(db, customer.id));
});
export const PATCH = withApiHandler("/api/v1/me/profile", async (request) => {
  const db = getPrisma(),
    customer = await requireCustomer(db, request);
  return apiSuccess(await updateProfile(db, customer.id, await readJsonBody(request)));
});
