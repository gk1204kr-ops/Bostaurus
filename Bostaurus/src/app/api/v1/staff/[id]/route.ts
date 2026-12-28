import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import * as service from "@/server/modules/access/service";
export const GET = protectedRoute("/api/v1/staff/[id]", "STAFF:VIEW", async (request, actor) => {
  return apiSuccess(await service.getStaff(getPrisma(), actor.id, resourceId(request)));
});
export const PATCH = protectedRoute(
  "/api/v1/staff/[id]",
  "STAFF:UPDATE",
  async (request, actor, requestId) => {
    return apiSuccess(
      await service.updateStaff(
        getPrisma(),
        actor.id,
        resourceId(request),
        await readJsonBody(request),
        requestId,
      ),
    );
  },
);
