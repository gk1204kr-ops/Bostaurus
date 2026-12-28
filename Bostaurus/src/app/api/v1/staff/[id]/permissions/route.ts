import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import * as service from "@/server/modules/access/service";

export const PATCH = protectedRoute(
  "/api/v1/staff/[id]/permissions",
  "STAFF:ASSIGN_ROLE",
  async (request, actor, requestId) =>
    apiSuccess(
      await service.setUserPermissions(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
