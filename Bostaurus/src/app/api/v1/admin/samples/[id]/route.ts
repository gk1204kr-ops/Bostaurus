import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffSample } from "@/server/modules/logistics/service";

export const GET = protectedRoute(
  "/api/v1/admin/samples/[id]",
  "SAMPLE:INTAKE",
  async (request, actor) =>
    apiSuccess(await getStaffSample(getPrisma(), actor.id, resourceId(request))),
);
