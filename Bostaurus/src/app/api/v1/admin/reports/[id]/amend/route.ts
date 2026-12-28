import { readJsonBody } from "@/server/api/body";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { amendReportSchema } from "@/server/modules/reporting/schemas";
import { amendReport } from "@/server/modules/reporting/service";

export const POST = protectedRoute(
  "/api/v1/admin/reports/[id]/amend",
  "REPORT:GENERATE",
  async (request, actor, requestId) => {
    const input = parseInput(amendReportSchema, await readJsonBody(request));
    return apiSuccess(
      await amendReport(getPrisma(), actor.id, resourceId(request, 1), input.reason, requestId),
      { status: 201 },
    );
  },
);
