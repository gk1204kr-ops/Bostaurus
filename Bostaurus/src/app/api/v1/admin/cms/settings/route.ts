import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { getPrisma } from "@/server/db/prisma";
import * as cms from "@/server/modules/cms/service";

export const GET = protectedRoute(
  "/api/v1/admin/cms/settings",
  "CMS:VIEW",
  async () => apiSuccess(await cms.getSiteSettings(getPrisma())),
);

export const PUT = protectedRoute(
  "/api/v1/admin/cms/settings",
  "CMS:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await cms.updateSiteSettings(getPrisma(), actor.id, await readJsonBody(request), requestId),
    ),
);
