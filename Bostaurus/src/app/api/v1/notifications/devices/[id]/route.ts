import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { currentMobilePrincipal } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { revokeDevice } from "@/server/modules/notification/service";

export const DELETE = withApiHandler("/api/v1/notifications/devices/[id]", async (request) => {
  const db = getPrisma();
  const customer = await currentMobilePrincipal(db, request);
  return apiSuccess(await revokeDevice(db, customer.id, resourceId(request)));
});
