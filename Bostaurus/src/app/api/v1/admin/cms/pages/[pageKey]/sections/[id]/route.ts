import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { protectedCmsRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { deletePageSection, updatePageSection } from "@/server/modules/cms/page-service";

export const PATCH = protectedCmsRoute(
  "/api/v1/admin/cms/pages/[pageKey]/sections/[id]",
  async (request, actor, requestId) =>
    apiSuccess(
      await updatePageSection(
        getPrisma(),
        actor.id,
        resourceId(request, 2),
        resourceId(request, 0),
        await readJsonBody(request),
        requestId,
      ),
    ),
);

export const DELETE = protectedCmsRoute(
  "/api/v1/admin/cms/pages/[pageKey]/sections/[id]",
  async (request, actor, requestId) =>
    apiSuccess(
      await deletePageSection(
        getPrisma(),
        actor.id,
        resourceId(request, 2),
        resourceId(request, 0),
        requestId,
      ),
    ),
);
