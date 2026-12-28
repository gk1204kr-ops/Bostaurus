import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getPlatformBaseUrl } from "@/lib/cms";

const ACCESS_COOKIE = "bostaurus_cust_access";
const REFRESH_COOKIE = "bostaurus_cust_refresh";

const ALLOWED_PREFIXES = [
  "auth/mobile/",
  "auth/customer/",
  "serviceability",
  "bookings",
  "payments/",
  "reports",
  "me/",
  "notifications",
  "catalogue/",
];

function isAllowedPath(joined: string): boolean {
  if (!joined || joined.includes("..") || joined.includes("\\")) return false;
  return ALLOWED_PREFIXES.some((prefix) => joined === prefix.replace(/\/$/, "") || joined.startsWith(prefix));
}

function setSessionCookies(res: NextResponse, accessToken: string, refreshToken: string) {
  const isProd = process.env.NODE_ENV === "production";
  res.cookies.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60,
  });
  res.cookies.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}

function clearSessionCookies(res: NextResponse) {
  res.cookies.delete(ACCESS_COOKIE);
  res.cookies.delete(REFRESH_COOKIE);
}

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const joined = path.join("/");
  if (!isAllowedPath(joined)) {
    return NextResponse.json(
      { success: false, error: { code: "FORBIDDEN", message: "Endpoint is not allowed." } },
      { status: 403 },
    );
  }

  const baseUrl = getPlatformBaseUrl();
  const targetUrl = `${baseUrl}/api/v1/${joined}${req.nextUrl.search}`;
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;

  const rawBody =
    req.method === "GET" || req.method === "HEAD" ? undefined : await req.text();

  const forward = async (token?: string) => {
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (rawBody !== undefined && rawBody.length > 0) {
      headers["Content-Type"] = req.headers.get("content-type") || "application/json";
    }
    const idempotencyKey = req.headers.get("idempotency-key");
    if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
    if (token) headers.Authorization = `Bearer ${token}`;

    return fetch(targetUrl, {
      method: req.method,
      headers,
      body: rawBody,
      cache: "no-store",
    });
  };

  let upstream = await forward(accessToken);
  let refreshedTokens: { accessToken: string; refreshToken: string } | null = null;

  if (upstream.status === 401 && refreshToken && !joined.startsWith("auth/")) {
    const refreshRes = await fetch(`${baseUrl}/api/v1/auth/mobile/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
    if (refreshRes.ok) {
      const refreshJson = (await refreshRes.json()) as {
        success?: boolean;
        data?: { accessToken?: string; refreshToken?: string };
      };
      if (refreshJson.success && refreshJson.data?.accessToken && refreshJson.data?.refreshToken) {
        accessToken = refreshJson.data.accessToken;
        refreshedTokens = {
          accessToken: refreshJson.data.accessToken,
          refreshToken: refreshJson.data.refreshToken,
        };
        upstream = await forward(accessToken);
      }
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await upstream.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "UPSTREAM_ERROR", message: "Unexpected API response." } },
      { status: upstream.status || 502 },
    );
  }

  const data = payload.data as Record<string, unknown> | undefined;
  let capturedTokens: { accessToken: string; refreshToken: string } | null = refreshedTokens;
  if (
    upstream.ok &&
    data &&
    typeof data === "object" &&
    data.tokens &&
    typeof data.tokens === "object"
  ) {
    const t = data.tokens as { accessToken?: string; refreshToken?: string };
    if (t.accessToken && t.refreshToken) {
      capturedTokens = { accessToken: t.accessToken, refreshToken: t.refreshToken };
      const sanitized = { ...data };
      delete sanitized.tokens;
      payload = { ...payload, data: sanitized };
    }
  }

  const res = NextResponse.json(payload, { status: upstream.status });
  if (capturedTokens) {
    setSessionCookies(res, capturedTokens.accessToken, capturedTokens.refreshToken);
  }
  if (joined === "auth/mobile/logout" || joined === "auth/customer/logout") {
    clearSessionCookies(res);
  }
  return res;
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PATCH = handleProxy;
export const PUT = handleProxy;
export const DELETE = handleProxy;
