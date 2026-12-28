import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { requestCustomerPasswordReset } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { limitEmailAccountRequest } from "@/server/auth/email-otp";

export const POST = withApiHandler("/api/v1/auth/mobile/forgot-password", async (request) => {
  const db = getPrisma();
  const input = await readJsonBody(request);
  await limitEmailAccountRequest(db, request, input, "customer-password-reset");
  return apiSuccess(await requestCustomerPasswordReset(db, input));
});
