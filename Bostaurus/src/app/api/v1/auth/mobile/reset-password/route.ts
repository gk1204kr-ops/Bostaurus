import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { resetCustomerPassword } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { limitEmailAccountRequest } from "@/server/auth/email-otp";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";

export const POST = withApiHandler(
  "/api/v1/auth/mobile/reset-password",
  async (request, requestId) => {
    const db = getPrisma();
    const input = await readJsonBody(request);
    if (input && typeof input === "object" && "email" in input)
      await limitEmailAccountRequest(db, request, input, "customer-email-reset", true);
    else await enforceRateLimit(db, "customer-link-reset", requestIdentity(request), 30, 900);
    return apiSuccess(await resetCustomerPassword(db, input, requestId));
  },
);
