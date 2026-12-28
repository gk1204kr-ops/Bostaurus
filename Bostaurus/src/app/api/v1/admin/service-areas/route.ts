import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { getPrisma } from "@/server/db/prisma";
import { listServiceAreas, saveServiceArea } from "@/server/modules/customer/service";
export const GET = protectedRoute(
  "/api/v1/admin/service-areas",
  "SERVICEABILITY:VIEW",
  async (_request, actor) => apiSuccess(await listServiceAreas(getPrisma(), actor.id)),
);
export const POST = protectedRoute(
  "/api/v1/admin/service-areas",
  "SERVICEABILITY:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await saveServiceArea(
        getPrisma(),
        actor.id,
        undefined,
        await readJsonBody(request),
        requestId,
      ),
      { status: 201 },
    ),
);
