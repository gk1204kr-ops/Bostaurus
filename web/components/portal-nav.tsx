"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { notifyAuthChanged, portalRequest } from "@/lib/portal";

const PORTAL_LINKS = [
  ["/portal/bookings", "My Bookings"],
  ["/portal/reports", "My Reports"],
  ["/portal/profile", "Profile & Addresses"],
  ["/serviceability", "Serviceability"],
  ["/basket", "Basket"],
] as const;

export function PortalNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await portalRequest("/auth/mobile/logout", { method: "POST" });
      notifyAuthChanged();
      router.push("/portal/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-subnav">
      <nav aria-label="Customer portal navigation">
        {PORTAL_LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className={pathname.startsWith(href) ? "active" : ""}
          >
            {label}
          </Link>
        ))}
      </nav>
      <button type="button" className="view-detail-btn" disabled={busy} onClick={() => void logout()}>
        {busy ? "Signing out…" : "Sign Out"}
      </button>
    </div>
  );
}
