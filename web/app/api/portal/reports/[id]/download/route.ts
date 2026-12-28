import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getPlatformBaseUrl } from "@/lib/cms";

const ACCESS_COOKIE = "bostaurus_cust_access";
const REFRESH_COOKIE = "bostaurus_cust_refresh";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;

  if (!accessToken) {
    return NextResponse.json(
      { success: false, error: { message: "Please sign in to access your report." } },
      { status: 401 },
    );
  }

  const baseUrl = getPlatformBaseUrl();
  const isDownload = req.nextUrl.searchParams.get("download") === "1";
  const upstreamUrl = `${baseUrl}/api/v1/reports/${encodeURIComponent(id)}/download?disposition=${
    isDownload ? "attachment" : "inline"
  }`;

  const fetchPdf = (token: string) =>
    fetch(upstreamUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/pdf",
      },
      cache: "no-store",
    });

  let upstream = await fetchPdf(accessToken);
  let refreshedTokens: { accessToken: string; refreshToken: string } | null = null;

  if (upstream.status === 401 && refreshToken) {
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
        upstream = await fetchPdf(accessToken);
      }
    }
  }

  if (!upstream.ok) {
    const text = await upstream.text();
    return new NextResponse(text || "Report unavailable", {
      status: upstream.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const bytes = await upstream.arrayBuffer();
  const contentDisposition =
    upstream.headers.get("content-disposition") ||
    `${isDownload ? "attachment" : "inline"}; filename="bostaurus-report.pdf"`;

  const res = new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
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
