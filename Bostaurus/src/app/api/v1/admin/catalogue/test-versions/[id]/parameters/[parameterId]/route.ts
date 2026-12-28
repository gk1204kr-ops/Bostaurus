import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { resourceId } from "@/server/api/route-input";
import * as catalogue from "@/server/modules/catalogue/service";

export const DELETE = protectedRoute(
  "/api/v1/admin/catalogue/test-versions/[id]/parameters/[parameterId]",
  "CATALOGUE:UPDATE",
  async (request, actor, requestId) =>
    apiSuccess(
      await catalogue.removeAssignedParameter(
        getPrisma(),
        actor.id,
        resourceId(request, 2),
        resourceId(request, 0),
        requestId,
      ),
    ),
);
