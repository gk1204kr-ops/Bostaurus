import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { resourceId } from "@/server/api/route-input";
import * as catalogue from "@/server/modules/catalogue/service";
export const POST = protectedRoute(
  "/api/v1/admin/catalogue/test-versions/[id]/publish",
  "CATALOGUE:PUBLISH",
  async (request, actor, requestId) =>
    apiSuccess(
      await catalogue.publishVersion(getPrisma(), actor.id, resourceId(request, 1), requestId),
    ),
);
