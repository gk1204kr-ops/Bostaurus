import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { getPrisma } from "@/server/db/prisma";
import { verifyOtp } from "@/server/modules/customer/service";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";
export const POST = withApiHandler("/api/v1/auth/customer/otp/verify", async (request) => {
  const db = getPrisma();
  await enforceRateLimit(db, "otp-verify", requestIdentity(request), 10, 10 * 60);
  return apiSuccess(await verifyOtp(db, await readJsonBody(request)));
});
