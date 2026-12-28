import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import * as catalogue from "@/server/modules/catalogue/service";
export const POST = protectedRoute(
  "/api/v1/admin/catalogue/test-versions/[id]/parameters",
  "CATALOGUE:UPDATE",
  async (request, actor, requestId) =>
    apiSuccess(
      await catalogue.assignParameter(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
      { status: 201 },
    ),
);
