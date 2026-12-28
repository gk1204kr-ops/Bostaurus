import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { submitLabResults } from "@/server/modules/laboratory/service";

export const POST = protectedRoute(
  "/api/v1/lab-tests/[id]/submit",
  "LAB_RESULT:SUBMIT",
  async (request, actor, requestId) =>
    apiSuccess(await submitLabResults(getPrisma(), actor.id, resourceId(request, 1), requestId)),
);
