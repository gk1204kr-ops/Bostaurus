import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { verifyReport } from "@/server/modules/reporting/service";

export const POST = protectedRoute(
  "/api/v1/admin/reports/[id]/verify",
  "REPORT:VERIFY",
  async (request, actor, requestId) =>
    apiSuccess(await verifyReport(getPrisma(), actor.id, resourceId(request, 1), requestId)),
);
