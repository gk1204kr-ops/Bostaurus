import Image from "next/image";
import Link from "next/link";
import type { CmsPublishedSection } from "@/lib/cms";

function ActionLink({ label, href, className }: { label: string; href: string; className: string }) {
  if (href.startsWith("http://") || href.startsWith("https://")) {
    return (
      <a className={className} href={href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  }
  return (
    <Link className={className} href={href.startsWith("/") ? href : `/${href}`}>
      {label}
    </Link>
  );
}

function SectionMedia({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="cms-dyn-media">
      <Image src={src} alt={alt} width={960} height={600} />
    </div>
  );
}

export function DynamicPageSections({ sections }: { sections?: CmsPublishedSection[] }) {
  if (!sections || sections.length === 0) return null;

  return (
    <div className="cms-dyn-wrap">
      {sections.map((sec) => {
        const items = Array.isArray(sec.items) ? sec.items : [];

        if (sec.sectionType === "BANNER_CTA") {
          return (
            <section className="cms-dyn-banner" key={sec.id} aria-label={sec.title}>
              {sec.imageUrl && (
                <Image
                  src={sec.imageUrl}
                  alt={sec.imageAlt || sec.title}
                  width={1400}
                  height={520}
                />
              )}
              <div className="cms-dyn-banner-copy">
                {sec.subtitle && <p className="cms-dyn-eyebrow" style={{ color: "#bfe3ff" }}>{sec.subtitle}</p>}
                <h2>{sec.title}</h2>
                {sec.description && <p>{sec.description}</p>}
                {sec.ctaLabel && sec.ctaHref && (
                  <div>
                    <ActionLink label={sec.ctaLabel} href={sec.ctaHref} className="primary-button" />
                  </div>
                )}
              </div>
            </section>
          );
        }

        if (sec.sectionType === "TITLE_IMAGE") {
          return (
            <section className="cms-dyn-card" key={sec.id}>
              {sec.subtitle && <p className="cms-dyn-eyebrow">{sec.subtitle}</p>}
              <h2 className="cms-dyn-title">{sec.title}</h2>
              {sec.imageUrl && <SectionMedia src={sec.imageUrl} alt={sec.imageAlt || sec.title} />}
            </section>
          );
        }

        if (sec.sectionType === "TEXT_IMAGE_SPLIT" || sec.sectionType === "TITLE_DESC_IMAGE") {
          const isLeft = sec.layoutVariant === "IMAGE_LEFT";
          return (
            <section className="cms-dyn-card" key={sec.id}>
              <div className={`cms-dyn-split ${isLeft ? "is-image-left" : ""}`}>
                <div>
                  {sec.subtitle && <p className="cms-dyn-eyebrow">{sec.subtitle}</p>}
                  <h2 className="cms-dyn-title">{sec.title}</h2>
                  {sec.description && <p className="cms-dyn-desc">{sec.description}</p>}
                  {sec.ctaLabel && sec.ctaHref && (
                    <div style={{ marginTop: 18 }}>
                      <ActionLink label={sec.ctaLabel} href={sec.ctaHref} className="primary-button" />
                    </div>
                  )}
                </div>
                {sec.imageUrl && <SectionMedia src={sec.imageUrl} alt={sec.imageAlt || sec.title} />}
              </div>
            </section>
          );
        }

        if (sec.sectionType === "IMAGE_GALLERY") {
          return (
            <section className="cms-dyn-card" key={sec.id}>
              {sec.subtitle && <p className="cms-dyn-eyebrow">{sec.subtitle}</p>}
              <h2 className="cms-dyn-title">{sec.title}</h2>
              <div className="cms-dyn-gallery">
                {items.map((item, idx) => (
                  <figure key={idx}>
                    {item.imageUrl && (
                      <Image
                        src={item.imageUrl}
                        alt={item.imageAlt || item.title || sec.title}
                        width={600}
                        height={400}
                      />
                    )}
                    {item.title && <figcaption>{item.title}</figcaption>}
                  </figure>
                ))}
              </div>
            </section>
          );
        }

        if (sec.sectionType === "SERVICE_CARDS" || sec.sectionType === "FEATURE_GRID") {
          return (
            <section className="cms-dyn-card" key={sec.id}>
              {sec.subtitle && <p className="cms-dyn-eyebrow">{sec.subtitle}</p>}
              <h2 className="cms-dyn-title">{sec.title}</h2>
              {sec.description && <p className="cms-dyn-desc">{sec.description}</p>}
              <div className="cms-dyn-grid">
                {items.map((item, idx) => (
                  <article className="cms-dyn-grid-card" key={idx}>
                    {item.imageUrl && (
                      <Image
                        src={item.imageUrl}
                        alt={item.imageAlt || item.title || sec.title}
                        width={540}
                        height={360}
                      />
                    )}
                    {item.badge && <span className="promo-badge">{item.badge}</span>}
                    <strong>{item.title}</strong>
                    {item.description && <p>{item.description}</p>}
                    {item.ctaLabel && item.ctaHref && (
                      <div style={{ marginTop: 6 }}>
                        <ActionLink label={item.ctaLabel} href={item.ctaHref} className="add-basket-btn" />
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          );
        }

        return (
          <section className="cms-dyn-card" key={sec.id}>
            {sec.subtitle && <p className="cms-dyn-eyebrow">{sec.subtitle}</p>}
            <h2 className="cms-dyn-title">{sec.title}</h2>
            {sec.description && <p className="cms-dyn-desc">{sec.description}</p>}
            {sec.imageUrl && (
              <div style={{ marginTop: 16 }}>
                <SectionMedia src={sec.imageUrl} alt={sec.imageAlt || sec.title} />
              </div>
            )}
            {sec.ctaLabel && sec.ctaHref && (
              <div style={{ marginTop: 18 }}>
                <ActionLink label={sec.ctaLabel} href={sec.ctaHref} className="primary-button" />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
