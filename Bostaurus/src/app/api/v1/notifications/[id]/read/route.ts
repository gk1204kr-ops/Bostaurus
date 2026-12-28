import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { currentMobilePrincipal } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { markNotificationRead } from "@/server/modules/notification/service";

export const PATCH = withApiHandler("/api/v1/notifications/[id]/read", async (request) => {
  const db = getPrisma();
  const customer = await currentMobilePrincipal(db, request);
  return apiSuccess(await markNotificationRead(db, customer.id, resourceId(request, 1)));
});
