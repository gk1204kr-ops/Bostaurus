import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { parseInput } from "@/server/api/validation";
import { loginSchema } from "@/server/modules/access/schemas";
import { assertSameOrigin } from "@/server/auth/http";
import { login } from "@/server/auth/service";
import { sessionCookie } from "@/server/auth/constants";
import { getPrisma } from "@/server/db/prisma";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";
export const POST = withApiHandler("/api/v1/auth/staff/login", async (request, requestId) => {
  assertSameOrigin(request);
  const db = getPrisma();
  await enforceRateLimit(db, "staff-login", requestIdentity(request), 10, 15 * 60);
  const input = parseInput(loginSchema, await readJsonBody(request));
  const result = await login(db, input.email, input.password, requestId);
  const response = apiSuccess(result.access);
  response.cookies.set(sessionCookie, result.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires: result.expiresAt,
  });
  return response;
});
