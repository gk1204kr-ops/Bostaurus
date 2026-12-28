import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listStaffSamples } from "@/server/modules/logistics/service";
import { sampleOperationsQuerySchema } from "@/server/modules/operations/schemas";

export const GET = protectedRoute(
  "/api/v1/admin/samples",
  "SAMPLE:INTAKE",
  async (request, actor) => {
    const query = parseInput(
      sampleOperationsQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return apiSuccess(
      await listStaffSamples(
        getPrisma(),
        actor.id,
        query.page,
        query.pageSize,
        query.status,
        query,
      ),
    );
  },
);
