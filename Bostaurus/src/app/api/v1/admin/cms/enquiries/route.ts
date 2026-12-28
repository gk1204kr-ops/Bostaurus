import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import * as cms from "@/server/modules/cms/service";

export const GET = protectedRoute(
  "/api/v1/admin/cms/enquiries",
  "CMS:VIEW",
  async (request, actor) =>
    apiSuccess(
      await cms.listEnquiries(
        getPrisma(),
        actor.id,
        Object.fromEntries(new URL(request.url).searchParams),
      ),
    ),
);
