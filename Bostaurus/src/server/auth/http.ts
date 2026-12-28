import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/server/db/prisma";
import { authenticateToken } from "./service";
import { sessionCookie } from "./constants";
import { authorize } from "@/server/authorization/policy";
import type { AccessDto, PermissionCode } from "@/contracts/access";
import { withApiHandler } from "@/server/api/handler";
import { AppError } from "@/server/api/errors";
import { authenticateMobileStaffToken } from "./mobile";

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    origin !== new URL(request.url).origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new AppError("FORBIDDEN");
}
const resolveCurrentAccess = cache(async (token: string | undefined) =>
  authenticateToken(getPrisma(), token),
);
export async function currentAccess() {
  const token = (await cookies()).get(sessionCookie)?.value;
  return resolveCurrentAccess(token);
}
export async function requirePageAccess(permission: PermissionCode) {
  const actor = await currentAccess();
  if (!actor) redirect("/login");
  try {
    authorize(actor, permission);
  } catch (error) {
    if (error instanceof AppError && error.code === "FORBIDDEN") notFound();
    throw error;
  }
  return actor;
}
export async function requireAnyCmsPageAccess() {
  const actor = await currentAccess();
  if (!actor) redirect("/login");
  const allowed =
    actor.isActive &&
    (actor.roles.includes("SUPER_ADMIN") ||
      actor.permissions.some((p) => p.startsWith("CMS:")));
  if (!allowed) notFound();
  return actor;
}
export function protectedRoute(
  route: string,
  permission: PermissionCode,
  handler: (request: NextRequest, actor: AccessDto, requestId: string) => Promise<NextResponse>,
) {
  return withApiHandler(route, async (request, requestId) => {
    const nextRequest = request as NextRequest;
    const bearer = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !bearer) assertSameOrigin(request);
    const db = getPrisma();
    const actor = bearer
      ? await authenticateMobileStaffToken(db, bearer)
      : await authenticateToken(db, nextRequest.cookies.get(sessionCookie)?.value);
    authorize(actor, permission);
    if (!actor) throw new AppError("AUTHENTICATION_REQUIRED");
    return handler(nextRequest, actor, requestId);
  });
}
export function protectedCmsRoute(
  route: string,
  handler: (request: NextRequest, actor: AccessDto, requestId: string) => Promise<NextResponse>,
) {
  return withApiHandler(route, async (request, requestId) => {
    const nextRequest = request as NextRequest;
    const bearer = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !bearer) assertSameOrigin(request);
    const db = getPrisma();
    const actor = bearer
      ? await authenticateMobileStaffToken(db, bearer)
      : await authenticateToken(db, nextRequest.cookies.get(sessionCookie)?.value);
    if (!actor) throw new AppError("AUTHENTICATION_REQUIRED");
    if (!actor.isActive) throw new AppError("FORBIDDEN");
    return handler(nextRequest, actor, requestId);
  });
}
