import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import * as cms from "@/server/modules/cms/service";

export const PATCH = protectedRoute(
  "/api/v1/admin/cms/enquiries/[id]",
  "CMS:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await cms.updateEnquiry(
        getPrisma(),
        actor.id,
        resourceId(request),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
