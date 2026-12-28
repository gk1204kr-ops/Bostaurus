import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { listAddresses, saveAddress } from "@/server/modules/customer/service";
export const GET = withApiHandler("/api/v1/me/addresses", async (request) => {
  const db = getPrisma(),
    c = await requireCustomer(db, request);
  return apiSuccess(await listAddresses(db, c.id));
});
export const POST = withApiHandler("/api/v1/me/addresses", async (request) => {
  const db = getPrisma(),
    c = await requireCustomer(db, request);
  return apiSuccess(await saveAddress(db, c.id, undefined, await readJsonBody(request)), {
    status: 201,
  });
});
