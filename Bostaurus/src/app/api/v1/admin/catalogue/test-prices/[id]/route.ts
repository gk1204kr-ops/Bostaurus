import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { updateTestPrice } from "@/server/modules/catalogue/service";

export const PATCH = protectedRoute(
  "/api/v1/admin/catalogue/test-prices/[id]",
  "PRICING:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await updateTestPrice(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
