import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { protectedCmsRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { updatePageSeo } from "@/server/modules/cms/page-service";

export const PUT = protectedCmsRoute(
  "/api/v1/admin/cms/pages/[pageKey]/seo",
  async (request, actor, requestId) =>
    apiSuccess(
      await updatePageSeo(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
