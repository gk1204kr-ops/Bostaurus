import { apiSuccess } from "@/server/api/response";
import { protectedCmsRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getAdminPageCmsWorkspace } from "@/server/modules/cms/page-service";

export const GET = protectedCmsRoute("/api/v1/admin/cms/pages", async (_request, actor) =>
  apiSuccess(await getAdminPageCmsWorkspace(getPrisma(), actor.id)),
);
