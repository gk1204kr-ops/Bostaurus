import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { assertSameOrigin } from "@/server/auth/http";
import { logout } from "@/server/auth/service";
import { sessionCookie } from "@/server/auth/constants";
import { getPrisma } from "@/server/db/prisma";
import type { NextRequest } from "next/server";
export const POST = withApiHandler("/api/v1/auth/staff/logout", async (request, requestId) => {
  assertSameOrigin(request);
  await logout(getPrisma(), (request as NextRequest).cookies.get(sessionCookie)?.value, requestId);
  const response = apiSuccess({ loggedOut: true });
  response.cookies.set(sessionCookie, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
  return response;
});
