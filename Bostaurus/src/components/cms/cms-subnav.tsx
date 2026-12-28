import Link from "next/link";

const CMS_NAV_ITEMS = [
  {
    href: "/admin/cms/builder",
    label: "0. Page Builder & SEO",
    hint: "Tab-by-tab Home, About, Services & Contact section builder + SEO",
  },
  {
    href: "/admin/cms",
    label: "1. Site, Hero & Page Banners",
    hint: "Logo, homepage hero, contact details, legal text & page headers",
  },
  {
    href: "/admin/cms/content",
    label: "2. Promo Banners & Sections",
    hint: "Web/app promotional banners, benefit cards & how-it-works steps",
  },
  {
    href: "/admin/cms/editorial",
    label: "3. Blog, News & Resources",
    hint: "Scientific blog articles, press announcements & downloadable PDFs",
  },
  {
    href: "/admin/cms/pages",
    label: "4. Sectors, Certs & FAQs",
    hint: "Industries served, quality certifications & customer FAQs",
  },
  {
    href: "/admin/cms/enquiries",
    label: "5. Enquiries Inbox",
    hint: "Customer messages & quote requests submitted on the public site",
  },
] as const;

export function CmsSubnav({ activeHref }: { activeHref: string }) {
  return (
    <div className="cms-subnav-wrap">
      <nav className="cms-subnav" aria-label="CMS Sections">
        {CMS_NAV_ITEMS.map((item) => {
          const isActive = item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`cms-subnav-card ${isActive ? "is-active" : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              <strong>{item.label}</strong>
              <span>{item.hint}</span>
            </Link>
          );
        })}
      </nav>
      <div className="cms-help-banner">
        <strong>Image &amp; Banner Upload Rules:</strong> Supported formats are{" "}
        <code>JPG</code>, <code>PNG</code>, and <code>WebP</code> up to <strong>3 MB</strong>.
        Use <strong>1600×700 px</strong> for Hero, <strong>1600×520 px</strong> for Page Top
        Banners, <strong>1200×500 px</strong> for Promo Carousels, and <strong>900×600 px</strong>{" "}
        for Blog/News/Sector cards. Uploaded images are saved directly to Cloudinary — click{" "}
        <strong>Save / Publish</strong> to push live to the public website &amp; Android app.
      </div>
      <div className="cms-help-banner" style={{ marginTop: 8 }}>
        <strong>Managing Public Services Page (`/services`):</strong> Live service categories,
        individual lab tests, pricing, and bundled packages are managed dynamically in{" "}
        <Link href="/admin/catalogue/categories">Categories</Link>,{" "}
        <Link href="/admin/catalogue/tests">Tests</Link>,{" "}
        <Link href="/admin/catalogue/packages">Packages</Link>, and{" "}
        <Link href="/admin/catalogue/pricing">Pricing</Link>. Highlighted service showcase cards can
        also be added under <strong>Promo Banners &amp; Sections → Homepage &amp; About Sections
        (Service Highlight)</strong>.
      </div>
    </div>
  );
}
