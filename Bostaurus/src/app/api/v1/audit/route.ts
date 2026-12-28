import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";

import { pagination } from "@/server/api/route-input";
import * as service from "@/server/modules/access/service";
export const GET = protectedRoute("/api/v1/audit", "AUDIT:VIEW", async (request, actor) => {
  const { page, pageSize } = pagination(request);
  return apiSuccess(await service.listAudit(getPrisma(), actor.id, page, pageSize));
});
