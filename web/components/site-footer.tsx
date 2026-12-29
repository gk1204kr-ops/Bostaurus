import Image from "next/image";
import Link from "next/link";
import type { CmsSiteSettings } from "@/lib/cms";

export function SiteFooter({
  settings,
  authenticated = false,
}: {
  settings: CmsSiteSettings;
  authenticated?: boolean;
}) {
  const parts = settings.brandName.trim().split(/\s+/);
  const firstWord = parts[0] || "BOSTAURUS";
  const restWords = parts.slice(1).join(" ") || "LAB";
  const telHref = `tel:${settings.phone.replace(/[^+\d]/g, "")}`;
  const platformUrl = (settings.platformUrl || "http://localhost:3000").replace(/\/+$/, "");

  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div className="footer-brand">
          <Link className="footer-logo" href="/">
            <span className="footer-logo-badge">
              <Image
                src={settings.logoUrl || "/brand/bostaurus-mark.png"}
                width={54}
                height={56}
                alt={`${settings.brandName} logo`}
              />
            </span>
            <span>
              <strong>
                {firstWord} <em>{restWords}</em>
              </strong>
              <small>{settings.brandTagline}</small>
            </span>
          </Link>
          <p>{settings.footerTagline}</p>
        </div>
        <div>
          <h3>Testing &amp; Portal</h3>
          <Link href="/services">Book a Test</Link>
          <Link href="/packages">Packages</Link>
          <Link href="/serviceability">Check Serviceability</Link>
          {authenticated ? (
            <>
              <Link href="/portal/bookings">My Bookings</Link>
              <Link href="/portal/reports">My Reports</Link>
              <Link href="/portal/profile">Profile &amp; Addresses</Link>
              <Link href="/basket">My Basket</Link>
            </>
          ) : (
            <Link href="/portal/login">Customer Sign In</Link>
          )}
        </div>
        <div>
          <h3>About &amp; Resources</h3>
          <Link href="/about">About Us</Link>
          <Link href="/sectors">Sectors We Serve</Link>
          <Link href="/certifications">Certifications</Link>
          <Link href="/news">News</Link>
          <Link href="/blog">Blog</Link>
          <Link href="/resources">Downloads</Link>
          <Link href="/faq">FAQs</Link>
        </div>
        <div>
          <h3>Contact Us</h3>
          <a href={telHref}>{settings.phone}</a>
          <a href={`mailto:${settings.email}`}>{settings.email}</a>
          <span>{settings.address}</span>
          <a href={`${platformUrl}/login`} target="_blank" rel="noreferrer">
            Staff &amp; Lab Admin Login →
          </a>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>
          © {new Date().getFullYear()} {settings.copyrightText}
        </span>
        <span className="footer-legal-links">
          <Link href="/privacy">Privacy Policy</Link> &nbsp;|&nbsp;{" "}
          <Link href="/terms">Terms &amp; Conditions</Link>
        </span>
      </div>
    </footer>
  );
}
