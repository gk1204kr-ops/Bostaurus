import { readJsonBody } from "@/server/api/body";
import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { generateReportSchema } from "@/server/modules/reporting/schemas";
import { generateReport } from "@/server/modules/reporting/service";

export const POST = protectedRoute(
  "/api/v1/admin/reports/generate",
  "REPORT:GENERATE",
  async (request, actor, requestId) => {
    const input = parseInput(generateReportSchema, await readJsonBody(request));
    return apiSuccess(await generateReport(getPrisma(), actor.id, input.sampleId, requestId), {
      status: 201,
    });
  },
);
