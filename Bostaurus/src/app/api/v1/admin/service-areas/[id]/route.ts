import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import { saveServiceArea } from "@/server/modules/customer/service";
export const PATCH = protectedRoute(
  "/api/v1/admin/service-areas/[id]",
  "SERVICEABILITY:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await saveServiceArea(
        getPrisma(),
        actor.id,
        resourceId(request),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
