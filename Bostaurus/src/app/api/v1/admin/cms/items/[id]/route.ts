import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import * as cms from "@/server/modules/cms/service";

export const PATCH = protectedRoute(
  "/api/v1/admin/cms/items/[id]",
  "CMS:MANAGE",
  async (request, actor, requestId) => {
    const kind = new URL(request.url).searchParams.get("kind") ?? "";
    return apiSuccess(
      await cms.saveCmsItem(
        getPrisma(),
        actor.id,
        kind,
        resourceId(request),
        await readJsonBody(request),
        requestId,
      ),
    );
  },
);

export const DELETE = protectedRoute(
  "/api/v1/admin/cms/items/[id]",
  "CMS:MANAGE",
  async (request, actor, requestId) => {
    const kind = new URL(request.url).searchParams.get("kind") ?? "";
    return apiSuccess(
      await cms.deleteCmsItem(getPrisma(), actor.id, kind, resourceId(request), requestId),
    );
  },
);
