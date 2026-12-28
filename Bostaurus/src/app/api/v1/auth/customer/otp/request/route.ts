import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { getPrisma } from "@/server/db/prisma";
import { requestOtp } from "@/server/modules/customer/service";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";
export const POST = withApiHandler("/api/v1/auth/customer/otp/request", async (request) => {
  const db = getPrisma();
  await enforceRateLimit(db, "otp-request", requestIdentity(request), 5, 10 * 60);
  return apiSuccess(await requestOtp(db, await readJsonBody(request)), { status: 202 });
});
