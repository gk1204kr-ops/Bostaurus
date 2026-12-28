import { readJsonBody } from "@/server/api/body";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getLabResults, saveLabResults } from "@/server/modules/laboratory/service";

export const GET = protectedRoute(
  "/api/v1/lab-tests/[id]/results",
  "LAB_TEST:VIEW",
  async (request, actor) =>
    apiSuccess(await getLabResults(getPrisma(), actor.id, resourceId(request, 1))),
);

export const PUT = protectedRoute(
  "/api/v1/lab-tests/[id]/results",
  "LAB_RESULT:EDIT",
  async (request, actor, requestId) =>
    apiSuccess(
      await saveLabResults(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        await readJsonBody(request),
        requestId,
      ),
    ),
);
