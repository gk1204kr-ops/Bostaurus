import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { getPrisma } from "@/server/db/prisma";
import * as cms from "@/server/modules/cms/service";

export const GET = protectedRoute(
  "/api/v1/admin/cms/items",
  "CMS:VIEW",
  async (request, actor) => {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    return apiSuccess(await cms.listCmsItems(getPrisma(), actor.id, params.kind ?? "", params));
  },
);

export const POST = protectedRoute(
  "/api/v1/admin/cms/items",
  "CMS:MANAGE",
  async (request, actor, requestId) => {
    const kind = new URL(request.url).searchParams.get("kind") ?? "";
    return apiSuccess(
      await cms.saveCmsItem(getPrisma(), actor.id, kind, undefined, await readJsonBody(request), requestId),
      { status: 201 },
    );
  },
);
