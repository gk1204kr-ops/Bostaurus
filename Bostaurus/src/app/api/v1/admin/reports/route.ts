import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { staffReportQuerySchema } from "@/server/modules/reporting/schemas";
import { listStaffReports } from "@/server/modules/reporting/service";

export const GET = protectedRoute(
  "/api/v1/admin/reports",
  "REPORT:VIEW",
  async (request, actor) => {
    const query = parseInput(
      staffReportQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return apiSuccess(await listStaffReports(getPrisma(), actor.id, query));
  },
);
