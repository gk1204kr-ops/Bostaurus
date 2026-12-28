import Image from "next/image";
import Link from "next/link";
import type { CmsSiteSettings } from "@/lib/cms";

export function SiteFooter({ settings }: { settings: CmsSiteSettings }) {
  const parts = settings.brandName.trim().split(/\s+/);
  const firstWord = parts[0] || "BOSTAURUS";
  const restWords = parts.slice(1).join(" ") || "LAB";
  const telHref = `tel:${settings.phone.replace(/[^+\d]/g, "")}`;

  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div className="footer-brand">
          <Link className="footer-logo" href="/">
            <Image src={settings.logoUrl || "/brand/bostaurus-mark.png"} width={70} height={74} alt="" />
            <span>
              <strong>
                {firstWord} <em>{restWords}</em>
              </strong>
              <small>BETTER TESTING. HEALTHIER FARMS.</small>
            </span>
          </Link>
          <p>{settings.footerTagline}</p>
        </div>
        <div>
          <h3>Quick Links</h3>
          <Link href="/">Home</Link>
          <Link href="/about">About Us</Link>
          <Link href="/services">Services</Link>
          <Link href="/sectors">Sectors We Serve</Link>
          <Link href="/certifications">Certifications</Link>
        </div>
        <div>
          <h3>Resources</h3>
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
