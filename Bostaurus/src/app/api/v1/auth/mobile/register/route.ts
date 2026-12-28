import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { registerCustomer } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";
import { limitEmailAccountRequest } from "@/server/auth/email-otp";

export const POST = withApiHandler("/api/v1/auth/mobile/register", async (request, requestId) => {
  const db = getPrisma();
  const input = await readJsonBody(request);
  await limitEmailAccountRequest(db, request, input, "mobile-customer-register");
  return apiSuccess(await registerCustomer(db, input, requestId), { status: 201 });
});
