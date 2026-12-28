import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { currentMobilePrincipal } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { registerDevice } from "@/server/modules/notification/service";

export const POST = withApiHandler("/api/v1/notifications/devices", async (request) => {
  const db = getPrisma();
  const customer = await currentMobilePrincipal(db, request);
  return apiSuccess(await registerDevice(db, customer.id, await readJsonBody(request)), {
    status: 201,
  });
});
