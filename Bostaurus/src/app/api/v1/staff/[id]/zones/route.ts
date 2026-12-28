import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import * as service from "@/server/modules/access/service";
export const PATCH = protectedRoute(
  "/api/v1/staff/[id]/zones",
  "STAFF:ASSIGN_ZONE",
  async (request, actor, requestId) => {
    return apiSuccess(
      await service.assignZones(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
    );
  },
);
