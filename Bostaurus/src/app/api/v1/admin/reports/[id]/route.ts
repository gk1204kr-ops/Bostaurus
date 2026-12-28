import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffReport } from "@/server/modules/reporting/service";

export const GET = protectedRoute(
  "/api/v1/admin/reports/[id]",
  "REPORT:VIEW",
  async (request, actor) =>
    apiSuccess(await getStaffReport(getPrisma(), actor.id, resourceId(request))),
);
