import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { Icon, type IconName } from "@/components/icon";
import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { HomeCataloguePreview } from "@/components/home-catalogue-preview";
import { ServiceIcon } from "@/components/service-icon";
import { testingServices, type ServiceKey } from "@/components/service-catalogue";
import { TrackSampleCard } from "@/components/track-sample-card";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";
import { toSlug } from "@/lib/slugs";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "home",
    "Bostaurus Lab | Agricultural Laboratory Testing",
    "Agricultural laboratory testing for animal feed, soil, water, plants and more with digital pickup tracking and verified reports.",
    "/",
  );
}

const allowedIcons = new Set<string>([
  "arrow",
  "atom",
  "beaker",
  "book",
  "chart",
  "check",
  "chevron",
  "clock",
  "dna",
  "document",
  "feed",
  "leaf",
  "location",
  "menu",
  "microscope",
  "package",
  "phone",
  "shield",
  "soil",
  "tubes",
  "truck",
  "water",
  "wheat",
]);

function safeIcon(icon: string | null, fallback: IconName): IconName {
  return icon && allowedIcons.has(icon) ? (icon as IconName) : fallback;
}

function mapServiceIconKey(codeOrName: string): ServiceKey {
  const s = codeOrName.toLowerCase();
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

export default async function HomePage() {
  const cms = await fetchPublicCms();
  const { settings, banners, sections, sectors, blogPosts, catalogue } = cms;

  const benefits = sections.filter((s) => s.kind === "BENEFIT");
  const steps = sections.filter((s) => s.kind === "PROCESS_STEP");
  const whyItems = sections.filter((s) => s.kind === "WHY_CHOOSE");
  const featuredSectors = sectors.filter((s) => s.featuredOnHome).slice(0, 4);
  const homeSectors = featuredSectors.length ? featuredSectors : sectors.slice(0, 4);
  const latestPost = blogPosts.find((p) => p.featuredOnHome) ?? blogPosts[0] ?? null;

  const serviceCategories = catalogue.categories.length
    ? catalogue.categories.slice(0, 6).map((cat) => ({
        key: mapServiceIconKey(cat.code + " " + cat.name),
        code: cat.code,
        title: cat.name,
        description: cat.description || testingServices[mapServiceIconKey(cat.name)].description,
      }))
    : (["feed", "water", "plant", "molasses", "other"] as ServiceKey[]).map((k) => ({
        key: k,
        code: k,
        title: testingServices[k].title,
        description: testingServices[k].description,
      }));

  return (
    <main className="home-page">
      <section className="home-hero shell" aria-labelledby="home-heading">
        <Image
          src={settings.heroImageUrl || "/images/figma/home-hero.png"}
          alt="Agricultural laboratory scientist using a microscope"
          fill
          priority
          sizes="100vw"
        />
        <div className="home-hero-fade" />
        <div className="home-hero-copy">
          <span>{settings.heroEyebrow}</span>
          <h1 id="home-heading">{settings.heroTitle}</h1>
          <p>{settings.heroSubtitle}</p>
          <div className="hero-cta-row">
            <Link className="primary-button" href={settings.heroCtaHref || "/services"}>
              {settings.heroCtaLabel || "Explore Testing Services"}
            </Link>
            <Link className="outline-button" href="/contact">
              Talk to Lab Team
            </Link>
          </div>
        </div>
      </section>

      {benefits.length > 0 && (
        <section className="benefit-strip shell" aria-label="Our laboratory strengths">
          {benefits.map((b) => (
            <article key={b.id}>
              <span className="round-icon">
                <Icon name={safeIcon(b.icon, "check")} />
              </span>
              <span>
                <strong>{b.title}</strong>
                {b.subtitle && <small>{b.subtitle}</small>}
              </span>
            </article>
          ))}
        </section>
      )}

      {banners.length > 0 && (
        <section className="home-section shell promo-strip-section" aria-label="Featured laboratory campaigns">
          <div className="promo-banner-grid">
            {banners.slice(0, 3).map((banner) => (
              <article key={banner.id} className="promo-banner-card">
                <div className="promo-banner-media">
                  <Image src={banner.imageUrl} alt={banner.title} fill sizes="(max-width: 760px) 100vw, 33vw" />
                </div>
                <div className="promo-banner-body">
                  {banner.badge && <span className="promo-badge">{banner.badge}</span>}
                  <strong>{banner.title}</strong>
                  <p>{banner.subtitle}</p>
                  {banner.ctaLabel && (
                    <Link href={banner.ctaHref || "/services"}>
                      {banner.ctaLabel} →
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="home-section shell" aria-labelledby="services-heading">
          <div className="section-heading-line">
          <div>
            <h2 id="services-heading">{settings.homeServicesTitle || "Our Testing Services"}</h2>
            <p>
              {settings.homeServicesSubtitle ||
                "Comprehensive testing solutions for agriculture, animal nutrition and feed industries."}
            </p>
          </div>
          <Link href="/services#catalogue-browser">View All Categories</Link>
        </div>
        <div className="home-service-grid">
          {serviceCategories.map((service) => (
            <Link
              className="service-card"
              href={`/services/${encodeURIComponent(toSlug(service.code || service.title))}`}
              key={service.code}
            >
              <ServiceIcon service={service.key} />
              <span className="service-card-copy">
                <strong>{service.title}</strong>
                <small>{service.description}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <HomeCataloguePreview tests={catalogue.tests} packages={catalogue.packages} />

      {steps.length > 0 && (
        <section className="process-band shell" aria-labelledby="process-heading">
          <div className="process-content">
            <h2 id="process-heading">{settings.homeProcessTitle || "How It Works"}</h2>
            <p>{settings.homeProcessSubtitle || "Simple steps to get your testing done"}</p>
            <div className="home-process-grid">
              {steps.map((step) => (
                <article key={step.id}>
                  <span className="round-icon large">
                    <Icon name={safeIcon(step.icon, "beaker")} size={32} />
                  </span>
                  <strong>{step.title}</strong>
                  {step.subtitle && <small>{step.subtitle}</small>}
                </article>
              ))}
            </div>
          </div>
          <div className="process-image">
            <Image
              src={settings.processImageUrl || "/images/figma/soil-hand.png"}
              alt="Gloved hands holding a healthy plant and soil sample"
              fill
              sizes="(max-width: 760px) 100vw, 30vw"
            />
          </div>
        </section>
      )}

      <section className="home-section shell" aria-labelledby="industries-heading">
        <div className="section-heading-line">
          <div>
            <h2 id="industries-heading">{settings.homeIndustriesTitle || "Industries We Serve"}</h2>
            <p>{settings.homeIndustriesSubtitle || "Serving diverse sectors with reliable testing solutions."}</p>
          </div>
        </div>
        <div className="home-sector-grid">
          {homeSectors.map((sector) => (
            <Link
              href={`/sectors/${encodeURIComponent(sector.slug || toSlug(sector.title))}`}
              key={sector.id}
            >
              <span>
                <Image
                  src={sector.imageUrl || "/images/figma/crop.png"}
                  alt={sector.title}
                  fill
                  sizes="(max-width: 560px) 90vw, (max-width: 1000px) 45vw, 20vw"
                />
              </span>
              <strong>{sector.title}</strong>
            </Link>
          ))}
          <Link className="more-sector" href="/sectors">
            More Sectors
          </Link>
        </div>
      </section>

      <section className="home-bottom shell" aria-label="More from Bostaurus Lab">
        <article className="why-card">
          <h2>Why Choose Bostaurus Lab?</h2>
          <ul>
            {whyItems.map((item) => (
              <li key={item.id}>
                <Check aria-hidden="true" size={18} />
                <span>{item.title}</span>
              </li>
            ))}
          </ul>
          <Link className="outline-button light" href="/about">
            Learn More
          </Link>
        </article>
        <TrackSampleCard platformUrl={settings.platformUrl} />
        <article className="insight-card">
          <h2>Latest Insights</h2>
          <span className="card-image">
            <Image
              src={latestPost?.coverImageUrl || "/images/figma/crop.png"}
              alt={latestPost?.title || "Healthy crop growing in agricultural soil"}
              fill
              sizes="(max-width: 760px) 90vw, 30vw"
            />
          </span>
          <strong>
            {latestPost?.title || "The Role of Soil Testing in Better Crop Yield"}
          </strong>
          <Link href={latestPost ? `/blog/${latestPost.slug}` : "/blog"}>Read More</Link>
        </article>
      </section>
      <DynamicPageSections sections={cms.pageSections?.home} />
    </main>
  );
}
