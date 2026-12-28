"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";
import type { CmsSiteSettings } from "@/lib/cms";

const links = [
  ["/", "Home"],
  ["/about", "About Us"],
  ["/services", "Services"],
  ["/sectors", "Sectors We Serve"],
  ["/certifications", "Certifications"],
  ["/news", "News"],
  ["/resources", "Resources"],
  ["/blog", "Blog"],
  ["/contact", "Contact Us"],
] as const;

export function SiteHeader({ settings }: { settings: CmsSiteSettings }) {
  const pathname = usePathname();
  const platformUrl = (settings.platformUrl || "http://localhost:3000").replace(/\/+$/, "");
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
          {links.map(([href, label]) => (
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
        <a className="login-button" href={`${platformUrl}/login`} target="_blank" rel="noreferrer">
          Login / Sign Up
        </a>
        <details className="mobile-nav">
          <summary aria-label="Open navigation">
            <Icon name="menu" />
          </summary>
          <nav aria-label="Mobile navigation">
            {links.map(([href, label]) => (
              <Link
                key={href}
                aria-current={pathname === href ? "page" : undefined}
                href={href}
              >
                {label}
              </Link>
            ))}
            <a href={`${platformUrl}/login`} target="_blank" rel="noreferrer">
              Login / Sign Up
            </a>
          </nav>
        </details>
      </div>
    </header>
  );
}
