import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { getPrisma } from "@/server/db/prisma";
import * as service from "@/server/modules/access/service";

export const GET = protectedRoute("/api/v1/roles", "ROLE:VIEW", async (_req, actor) =>
  apiSuccess(await service.listRolesDetailed(getPrisma(), actor.id)),
);

export const POST = protectedRoute("/api/v1/roles", "ROLE:MANAGE", async (request, actor, requestId) =>
  apiSuccess(await service.createCustomRole(getPrisma(), actor.id, await readJsonBody(request), requestId), {
    status: 201,
  }),
);
