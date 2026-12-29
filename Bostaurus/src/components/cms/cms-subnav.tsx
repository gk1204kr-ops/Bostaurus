import Link from "next/link";

const CMS_NAV_ITEMS = [
  { href: "/admin/cms/builder", label: "Pages & SEO Studio" },
  { href: "/admin/cms", label: "Brand, Logo & Contact" },
  { href: "/admin/cms/content", label: "Promo Carousels" },
  { href: "/admin/cms/editorial", label: "Blog, News & Guides" },
  { href: "/admin/cms/pages", label: "Sectors, Certs & FAQs" },
  { href: "/admin/cms/enquiries", label: "Enquiries" },
] as const;

export function CmsSubnav({ activeHref }: { activeHref: string }) {
  return (
    <div className="cms-studio-topbar">
      <nav className="cms-studio-pills" aria-label="Website Studio Sections">
        {CMS_NAV_ITEMS.map((item) => {
          const isActive = item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`cms-studio-pill ${isActive ? "is-active" : ""}`}
              aria-current={isActive ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <details className="cms-studio-tips">
        <summary>Image Specs &amp; Catalogue Guide</summary>
        <div className="cms-studio-tips-body">
          <p>
            <strong>Image Rules:</strong> JPG, PNG, WebP up to <strong>3 MB</strong>. Hero:{" "}
            <code>1600×700</code> · Page Banner: <code>1600×520</code> · Cards:{" "}
            <code>900×600</code>. Uploads save directly to Cloudinary.
          </p>
          <p>
            <strong>Services &amp; Pricing:</strong> Live lab tests, categories, prices &amp;
            packages on <code>/services</code> are managed in{" "}
            <Link href="/admin/catalogue/categories">Categories</Link>,{" "}
            <Link href="/admin/catalogue/tests">Tests</Link>, and{" "}
            <Link href="/admin/catalogue/packages">Packages</Link>.
          </p>
        </div>
      </details>
    </div>
  );
}
