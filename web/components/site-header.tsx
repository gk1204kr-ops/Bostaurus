"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./icon";
import type { CmsSiteSettings } from "@/lib/cms";
import { readBasket, subscribeBasket } from "@/lib/portal";

const desktopLinks = [
  ["/", "Home"],
  ["/about", "About Us"],
  ["/services", "Services"],
  ["/packages", "Packages"],
  ["/portal/bookings", "My Bookings"],
  ["/contact", "Contact Us"],
] as const;

const mobileLinks = [
  ["/", "Home"],
  ["/about", "About Us"],
  ["/services", "Services"],
  ["/packages", "Packages"],
  ["/serviceability", "Serviceability"],
  ["/portal/bookings", "My Bookings"],
  ["/portal/reports", "Reports"],
  ["/contact", "Contact Us"],
] as const;

export function SiteHeader({ settings }: { settings: CmsSiteSettings }) {
  const pathname = usePathname();
  const [basketCount, setBasketCount] = useState(0);

  useEffect(() => {
    setBasketCount(readBasket().length);
    return subscribeBasket((items) => setBasketCount(items.length));
  }, []);

  const parts = settings.brandName.trim().split(/\s+/);
  const firstWord = parts[0] || "BOSTAURUS";
  const restWords = parts.slice(1).join(" ") || "LAB";

  return (
    <header className="site-header">
      <div className="shell header-row">
        <Link className="site-brand" href="/" aria-label={`${settings.brandName} home`}>
          <Image src={settings.logoUrl || "/brand/bostaurus-mark.png"} width={74} height={78} alt="" priority />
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
              className={pathname === href ? "active" : ""}
              aria-current={pathname === href ? "page" : undefined}
              href={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Link className="basket-cta-pill" href="/basket">
            Basket ({basketCount})
          </Link>
          <Link className="login-button" href="/portal/login">
            Customer Portal
          </Link>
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
            <Link href="/basket">Basket ({basketCount})</Link>
            <Link href="/portal/profile">My Profile</Link>
            <Link href="/portal/login">Customer Login / Sign Up</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
