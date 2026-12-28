import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import { getStaffPayment } from "@/server/modules/payment/service";

export const GET = protectedRoute(
  "/api/v1/admin/payments/[id]",
  "PAYMENT:VIEW",
  async (request, actor) =>
    apiSuccess(await getStaffPayment(getPrisma(), actor.id, resourceId(request))),
);
