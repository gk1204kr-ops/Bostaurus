import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { pagination } from "@/server/api/route-input";
import * as service from "@/server/modules/access/service";
export const GET = protectedRoute("/api/v1/zones", "ZONE:VIEW", async (request, actor) => {
  const { page, pageSize } = pagination(request);
  return apiSuccess(await service.listZones(getPrisma(), actor.id, page, pageSize));
});
export const POST = protectedRoute(
  "/api/v1/zones",
  "ZONE:CREATE",
  async (request, actor, requestId) => {
    return apiSuccess(
      await service.saveZone(
        getPrisma(),
        actor.id,
        undefined,
        await readJsonBody(request),
        requestId,
      ),
      { status: 201 },
    );
  },
);
