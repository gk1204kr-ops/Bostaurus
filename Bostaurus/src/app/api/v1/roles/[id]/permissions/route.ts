import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import * as service from "@/server/modules/access/service";

export const PATCH = protectedRoute(
  "/api/v1/roles/[id]/permissions",
  "ROLE:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await service.updateRolePermissions(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
