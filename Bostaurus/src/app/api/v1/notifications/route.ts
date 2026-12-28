import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { currentMobilePrincipal } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { listNotifications } from "@/server/modules/notification/service";

export const GET = withApiHandler("/api/v1/notifications", async (request) => {
  const db = getPrisma();
  const customer = await currentMobilePrincipal(db, request);
  return apiSuccess(
    await listNotifications(db, customer.id, Object.fromEntries(new URL(request.url).searchParams)),
  );
});
