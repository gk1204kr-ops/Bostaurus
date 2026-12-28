import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { analyticsQuerySchema } from "@/server/modules/analytics/schemas";
import { getOperationalAnalytics } from "@/server/modules/analytics/service";

export const GET = protectedRoute(
  "/api/v1/admin/analytics",
  "ANALYTICS:VIEW",
  async (request, actor) => {
    const query = parseInput(
      analyticsQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return apiSuccess(await getOperationalAnalytics(getPrisma(), actor.id, query));
  },
);
