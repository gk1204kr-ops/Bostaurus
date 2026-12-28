import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { protectedCmsRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { createPageSection } from "@/server/modules/cms/page-service";

export const POST = protectedCmsRoute(
  "/api/v1/admin/cms/pages/[pageKey]/sections",
  async (request, actor, requestId) =>
    apiSuccess(
      await createPageSection(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
      { status: 201 },
    ),
);
