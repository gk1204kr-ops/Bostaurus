import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/customer-session";
import { getPlatformBaseUrl } from "@/lib/cms";

export async function GET() {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;

  if (!accessToken && !refreshToken) {
    return NextResponse.json({ authenticated: false, customer: null });
  }

  const baseUrl = getPlatformBaseUrl();
  const fetchMe = (token: string) =>
    fetch(`${baseUrl}/api/v1/me/profile`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });

  let upstream = accessToken ? await fetchMe(accessToken) : null;
  let refreshedTokens: { accessToken: string; refreshToken: string } | null = null;

  if ((!upstream || upstream.status === 401) && refreshToken) {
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
        upstream = await fetchMe(accessToken);
      }
    }
  }

  if (!upstream?.ok) {
    const res = NextResponse.json({ authenticated: false, customer: null });
    res.cookies.delete(ACCESS_COOKIE);
    res.cookies.delete(REFRESH_COOKIE);
    return res;
  }

  const json = (await upstream.json()) as {
    success?: boolean;
    data?: { id: string; fullName: string; email: string | null; phone: string | null };
  };
  if (!json.success || !json.data) {
    return NextResponse.json({ authenticated: false, customer: null });
  }

  const res = NextResponse.json({
    authenticated: true,
    customer: {
      id: json.data.id,
      fullName: json.data.fullName,
      email: json.data.email ?? null,
      phone: json.data.phone ?? null,
    },
  });

  if (refreshedTokens) {
    const isProd = process.env.NODE_ENV === "production";
    res.cookies.set(ACCESS_COOKIE, refreshedTokens.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 60 * 60,
    });
    res.cookies.set(REFRESH_COOKIE, refreshedTokens.refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
  }

  return res;
}
