import Image from "next/image";
import Link from "next/link";
import { Catalogue } from "@/components/catalogue";
import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { Icon } from "@/components/icon";
import { PageBanner } from "@/components/page-banner";
import { ServiceIcon } from "@/components/service-icon";
import { type ServiceKey } from "@/components/service-catalogue";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";
import { toSlug } from "@/lib/slugs";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "services",
    "Services",
    "Explore Bostaurus Lab commercial tests, bundled packages, and turnaround times.",
    "/services",
  );
}

function mapIcon(text: string): ServiceKey {
  const s = text.toLowerCase();
  if (s.includes("feed")) return "feed";
  if (s.includes("soil")) return "soil";
  if (s.includes("water")) return "water";
  if (s.includes("plant") || s.includes("forage")) return "plant";
  if (s.includes("molasses") || s.includes("sugar")) return "molasses";
  if (s.includes("mycotoxin") || s.includes("toxin")) return "mycotoxin";
  if (s.includes("oil") || s.includes("fat")) return "oil";
  if (s.includes("mineral")) return "mineral";
  if (s.includes("chem")) return "chemical";
  if (s.includes("nutri")) return "nutrition";
  return "other";
}

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [cms, params] = await Promise.all([fetchPublicCms(), searchParams]);
  const rawCategory = typeof params.category === "string" ? params.category.trim() : "";
  const matchedCat = cms.catalogue.categories.find(
    (c) => c.code === rawCategory || c.id === rawCategory,
  );
  const initialCategory = matchedCat ? matchedCat.code : "all";
  const initialView = params.view === "packages" ? "packages" : "tests";
  const serviceHighlights = cms.sections.filter((s) => s.kind === "SERVICE_HIGHLIGHT");

  return (
    <main>
      <PageBanner
        title={cms.settings.servicesBannerTitle || "Our Testing Services"}
        subtitle={
          cms.settings.servicesBannerSubtitle ||
          "Comprehensive, accurate and reliable testing services for a healthier and more productive tomorrow."
        }
        image={cms.settings.servicesBannerImageUrl || "/images/figma/services-hero.png"}
        active="Services"
      />
      <section className="content-section shell">
        {cms.catalogue.categories.length > 0 && (
          <div className="service-category-grid">
            {cms.catalogue.categories.map((cat) => (
              <Link
                className={`service-card${initialCategory === cat.code ? " is-selected" : ""}`}
                href={`/services/${encodeURIComponent(toSlug(cat.code || cat.name))}`}
                key={cat.id}
              >
                <ServiceIcon service={mapIcon(cat.code + " " + cat.name)} />
                <span className="service-card-copy">
                  <strong>{cat.name}</strong>
                  <small>{cat.description || "Laboratory analytical testing"}</small>
                </span>
              </Link>
            ))}
          </div>
        )}

        {serviceHighlights.length > 0 && (
          <div className="service-highlights-grid">
            {serviceHighlights.map((item) => (
              <article key={item.id} className="service-highlight-card">
                {item.imageUrl && (
                  <div className="service-highlight-img">
                    <Image
                      src={item.imageUrl}
                      alt={item.title}
                      fill
                      sizes="(max-width: 760px) 100vw, 33vw"
                    />
                  </div>
                )}
                <div className="service-highlight-body">
                  {item.subtitle && <small>{item.subtitle}</small>}
                  <h3>{item.title}</h3>
                  {item.description && <p>{item.description}</p>}
                  {item.ctaLabel && (
                    <Link className="view-detail-btn" href={item.ctaHref || "#catalogue-browser"}>
                      {item.ctaLabel} <Icon name="arrow" size={16} />
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <div id="catalogue-browser">
          <Catalogue
            categories={cms.catalogue.categories}
            tests={cms.catalogue.tests}
            packages={cms.catalogue.packages}
            platformUrl={cms.settings.platformUrl}
            initialCategory={initialCategory}
            initialView={initialView}
          />
        </div>
        <article className="custom-test" id="custom-test">
          <span className="round-icon">
            <Icon name="beaker" />
          </span>
          <div>
            <h2>{cms.settings.customTestTitle || "Need a Custom Test?"}</h2>
            <p>
              {cms.settings.customTestSubtitle ||
                "Contact our team for specialised testing requirements or bulk farm contracts."}
            </p>
          </div>
          <Link className="primary-button" href="/contact?subject=Custom%20Test%20Requirement">
            Contact Us
          </Link>
        </article>
      </section>
      <DynamicPageSections sections={cms.pageSections?.services} />
    </main>
  );
}
