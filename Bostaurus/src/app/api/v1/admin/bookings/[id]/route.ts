import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import { getOperationalBooking } from "@/server/modules/operations/service";

export const GET = protectedRoute(
  "/api/v1/admin/bookings/[id]",
  "BOOKING:VIEW",
  async (request, actor) =>
    apiSuccess(await getOperationalBooking(getPrisma(), actor.id, resourceId(request))),
);
