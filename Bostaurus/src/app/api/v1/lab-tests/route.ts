import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { labTestQuerySchema } from "@/server/modules/laboratory/schemas";
import { listLabTests } from "@/server/modules/laboratory/service";

export const GET = protectedRoute("/api/v1/lab-tests", "LAB_TEST:VIEW", async (request, actor) => {
  const query = parseInput(
    labTestQuerySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );
  return apiSuccess(await listLabTests(getPrisma(), actor.id, query));
});
