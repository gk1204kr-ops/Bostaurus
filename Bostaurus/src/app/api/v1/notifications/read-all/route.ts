import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { currentMobilePrincipal } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { markAllNotificationsRead } from "@/server/modules/notification/service";

export const POST = withApiHandler("/api/v1/notifications/read-all", async (request) => {
  const db = getPrisma();
  const customer = await currentMobilePrincipal(db, request);
  return apiSuccess(await markAllNotificationsRead(db, customer.id));
});
