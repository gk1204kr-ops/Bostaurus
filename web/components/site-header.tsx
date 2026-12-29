"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "./icon";
import type { CmsSiteSettings } from "@/lib/cms";
import { notifyAuthChanged, portalRequest, readBasket, subscribeAuth, subscribeBasket } from "@/lib/portal";

const publicDesktopLinks = [
  ["/", "Home"],
  ["/about", "About Us"],
  ["/services", "Services"],
  ["/sectors", "Sectors We Serve"],
  ["/packages", "Packages"],
  ["/contact", "Contact Us"],
] as const;

const authDesktopLinks = [
  ["/", "Home"],
  ["/services", "Services"],
  ["/sectors", "Sectors"],
  ["/portal/bookings", "My Bookings"],
  ["/portal/reports", "My Reports"],
  ["/portal/profile", "Profile & Addresses"],
] as const;

const publicMobileLinks = [
  ["/", "Home"],
  ["/about", "About Us"],
  ["/services", "Services"],
  ["/sectors", "Sectors We Serve"],
  ["/packages", "Packages"],
  ["/serviceability", "Serviceability"],
  ["/contact", "Contact Us"],
] as const;

const authMobileLinks = [
  ["/", "Home"],
  ["/services", "Services"],
  ["/sectors", "Sectors We Serve"],
  ["/packages", "Packages"],
  ["/serviceability", "Serviceability"],
  ["/portal/bookings", "My Bookings"],
  ["/portal/reports", "My Reports"],
  ["/portal/profile", "Profile & Addresses"],
  ["/about", "About Us"],
  ["/contact", "Contact Us"],
] as const;

export function SiteHeader({
  settings,
  initialAuthenticated = false,
}: {
  settings: CmsSiteSettings;
  initialAuthenticated?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [basketCount, setBasketCount] = useState(0);
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);

  const syncSession = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/session", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { authenticated?: boolean };
      setAuthenticated(Boolean(data.authenticated));
    } catch {
      // Keep current state on transient network error
    }
  }, []);

  useEffect(() => {
    setAuthenticated(initialAuthenticated);
  }, [initialAuthenticated]);

  useEffect(() => {
    setBasketCount(readBasket().length);
    const unsubBasket = subscribeBasket((items) => setBasketCount(items.length));
    const unsubAuth = subscribeAuth(() => {
      void syncSession();
    });
    return () => {
      unsubBasket();
      unsubAuth();
    };
  }, [syncSession]);

  useEffect(() => {
    void syncSession();
  }, [pathname, syncSession]);

  async function handleLogout() {
    await portalRequest("/auth/mobile/logout", { method: "POST" });
    setAuthenticated(false);
    notifyAuthChanged();
    if (pathname.startsWith("/portal") || pathname === "/basket") {
      router.push("/portal/login");
    }
    router.refresh();
  }

  const desktopLinks = authenticated ? authDesktopLinks : publicDesktopLinks;
  const mobileLinks = authenticated ? authMobileLinks : publicMobileLinks;

  const parts = settings.brandName.trim().split(/\s+/);
  const firstWord = parts[0] || "BOSTAURUS";
  const restWords = parts.slice(1).join(" ") || "LAB";

  return (
    <header className="site-header">
      <div className="shell header-row">
        <Link className="site-brand" href="/" aria-label={`${settings.brandName} home`}>
          <Image src={settings.logoUrl || "/brand/bostaurus-mark.png"} width={64} height={68} alt="" priority />
          <span>
            <strong>
              {firstWord} <em>{restWords}</em>
            </strong>
            <small>{settings.brandTagline}</small>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          {desktopLinks.map(([href, label]) => (
            <Link
              key={href}
              className={pathname === href || (href !== "/" && pathname.startsWith(href + "/")) ? "active" : ""}
              aria-current={pathname === href ? "page" : undefined}
              href={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          {authenticated ? (
            <>
              <Link className="basket-cta-pill" href="/basket">
                Basket ({basketCount})
              </Link>
              <Link className="login-button" href="/portal/bookings">
                Portal
              </Link>
            </>
          ) : (
            <Link className="login-button" href="/portal/login">
              Customer Portal
            </Link>
          )}
        </div>
        <details className="mobile-nav">
          <summary aria-label="Open navigation">
            <Icon name="menu" />
          </summary>
          <nav aria-label="Mobile navigation">
            {mobileLinks.map(([href, label]) => (
              <Link
                key={href}
                aria-current={pathname === href ? "page" : undefined}
                href={href}
              >
                {label}
              </Link>
            ))}
            {authenticated ? (
              <>
                <Link href="/basket">Basket ({basketCount})</Link>
                <button
                  type="button"
                  style={{
                    textAlign: "left",
                    padding: "10px 12px",
                    border: 0,
                    background: "transparent",
                    fontWeight: 700,
                    fontSize: 15,
                    color: "#b91c1c",
                    cursor: "pointer",
                  }}
                  onClick={() => void handleLogout()}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link href="/portal/login">Customer Login / Sign Up</Link>
            )}
          </nav>
        </details>
      </div>
    </header>
  );
}
