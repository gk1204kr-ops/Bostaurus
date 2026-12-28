import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import * as catalogue from "@/server/modules/catalogue/service";
export const GET = protectedRoute(
  "/api/v1/admin/catalogue/sample-types",
  "CATALOGUE:VIEW",
  async (request, actor) =>
    apiSuccess(
      await catalogue.listSampleTypes(
        getPrisma(),
        actor.id,
        Object.fromEntries(new URL(request.url).searchParams),
      ),
    ),
);
export const POST = protectedRoute(
  "/api/v1/admin/catalogue/sample-types",
  "CATALOGUE:CREATE",
  async (request, actor, requestId) =>
    apiSuccess(
      await catalogue.saveSampleType(
        getPrisma(),
        actor.id,
        undefined,
        await readJsonBody(request),
        requestId,
      ),
      { status: 201 },
    ),
);
