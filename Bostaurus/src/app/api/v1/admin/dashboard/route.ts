import { apiSuccess } from "@/server/api/response";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getOperationsDashboard } from "@/server/modules/operations/service";

export const GET = protectedRoute(
  "/api/v1/admin/dashboard",
  "DASHBOARD:VIEW",
  async (_request, actor) => apiSuccess(await getOperationsDashboard(getPrisma(), actor.id)),
);
