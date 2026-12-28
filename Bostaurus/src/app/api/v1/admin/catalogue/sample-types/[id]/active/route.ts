import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import * as catalogue from "@/server/modules/catalogue/service";
export const PATCH = protectedRoute(
  "/api/v1/admin/catalogue/sample-types/[id]/active",
  "CATALOGUE:UPDATE",
  async (request, actor, requestId) =>
    apiSuccess(
      await catalogue.setSampleTypeActive(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        ((await readJsonBody(request)) as { isActive: boolean }).isActive,
        requestId,
      ),
    ),
);
