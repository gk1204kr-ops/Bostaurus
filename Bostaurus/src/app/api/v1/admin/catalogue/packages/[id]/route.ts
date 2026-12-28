import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import * as catalogue from "@/server/modules/catalogue/service";
export const GET = protectedRoute(
  "/api/v1/admin/catalogue/packages/[id]",
  "PACKAGE:VIEW",
  async (request, actor) =>
    apiSuccess(await catalogue.getPackage(getPrisma(), actor.id, resourceId(request))),
);
export const PATCH = protectedRoute(
  "/api/v1/admin/catalogue/packages/[id]",
  "PACKAGE:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await catalogue.savePackage(
        getPrisma(),
        actor.id,
        resourceId(request),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
