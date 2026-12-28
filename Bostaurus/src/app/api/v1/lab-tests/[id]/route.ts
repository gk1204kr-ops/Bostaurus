import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getLabTest } from "@/server/modules/laboratory/service";

export const GET = protectedRoute(
  "/api/v1/lab-tests/[id]",
  "LAB_TEST:VIEW",
  async (request, actor) =>
    apiSuccess(await getLabTest(getPrisma(), actor.id, resourceId(request))),
);
