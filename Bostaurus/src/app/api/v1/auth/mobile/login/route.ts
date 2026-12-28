import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { loginMobile } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";

export const POST = withApiHandler("/api/v1/auth/mobile/login", async (request, requestId) => {
  const db = getPrisma();
  await enforceRateLimit(db, "mobile-credential-login", requestIdentity(request), 10, 15 * 60);
  return apiSuccess(await loginMobile(db, await readJsonBody(request), requestId));
});
