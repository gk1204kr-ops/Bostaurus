import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { pagination } from "@/server/api/route-input";
import * as service from "@/server/modules/access/service";
export const GET = protectedRoute("/api/v1/staff", "STAFF:VIEW", async (request, actor) => {
  const { page, pageSize } = pagination(request);
  return apiSuccess(await service.listStaff(getPrisma(), actor.id, page, pageSize));
});
export const POST = protectedRoute(
  "/api/v1/staff",
  "STAFF:CREATE",
  async (request, actor, requestId) => {
    return apiSuccess(
      await service.createStaff(getPrisma(), actor.id, await readJsonBody(request), requestId),
      { status: 201 },
    );
  },
);
