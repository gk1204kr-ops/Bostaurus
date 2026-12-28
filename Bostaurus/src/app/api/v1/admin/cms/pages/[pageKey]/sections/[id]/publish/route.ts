import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedCmsRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { publishPageSection } from "@/server/modules/cms/page-service";

export const POST = protectedCmsRoute(
  "/api/v1/admin/cms/pages/[pageKey]/sections/[id]/publish",
  async (request, actor, requestId) =>
    apiSuccess(
      await publishPageSection(
        getPrisma(),
        actor.id,
        resourceId(request, 3),
        resourceId(request, 1),
        requestId,
      ),
    ),
);
