import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import * as catalogue from "@/server/modules/catalogue/service";
export const GET = protectedRoute(
  "/api/v1/admin/catalogue/packages",
  "PACKAGE:VIEW",
  async (request, actor) =>
    apiSuccess(
      await catalogue.listPackages(
        getPrisma(),
        actor.id,
        Object.fromEntries(new URL(request.url).searchParams),
      ),
    ),
);
export const POST = protectedRoute(
  "/api/v1/admin/catalogue/packages",
  "PACKAGE:MANAGE",
  async (request, actor, requestId) =>
    apiSuccess(
      await catalogue.savePackage(
        getPrisma(),
        actor.id,
        undefined,
        await readJsonBody(request),
        requestId,
      ),
      { status: 201 },
    ),
);
