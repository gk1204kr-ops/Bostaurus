import { cookies } from "next/headers";
import { getPlatformBaseUrl } from "./cms";

export const ACCESS_COOKIE = "bostaurus_cust_access";
export const REFRESH_COOKIE = "bostaurus_cust_refresh";

export interface CustomerSessionInfo {
  authenticated: boolean;
  customer: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
  } | null;
}

export async function getServerCustomerSession(): Promise<CustomerSessionInfo> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) {
    return { authenticated: false, customer: null };
  }

  const baseUrl = getPlatformBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/api/v1/me/profile`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { authenticated: false, customer: null };
    const json = (await res.json()) as {
      success?: boolean;
      data?: { id: string; fullName: string; email: string | null; phone: string | null };
    };
    if (!json.success || !json.data) {
      return { authenticated: false, customer: null };
    }
    return {
      authenticated: true,
      customer: {
        id: json.data.id,
        fullName: json.data.fullName,
        email: json.data.email ?? null,
        phone: json.data.phone ?? null,
      },
    };
  } catch {
    return { authenticated: false, customer: null };
  }
}
