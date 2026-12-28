import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { parseInput } from "@/server/api/validation";
import { refreshSchema } from "@/server/modules/customer/schemas";
import { rotateMobileSession } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";

export const POST = withApiHandler("/api/v1/auth/mobile/refresh", async (request) => {
  const db = getPrisma();
  await enforceRateLimit(db, "mobile-refresh", requestIdentity(request), 30, 15 * 60);
  const input = parseInput(refreshSchema, await readJsonBody(request));
  return apiSuccess(await rotateMobileSession(db, input.refreshToken));
});
