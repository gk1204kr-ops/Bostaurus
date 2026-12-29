import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogueActionButton } from "@/components/catalogue-action-button";
import { Icon } from "@/components/icon";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms, resolveTestVersion } from "@/lib/cms";
import { getSiteOrigin } from "@/lib/seo";
import { toSlug } from "@/lib/slugs";

function findSector(cms: Awaited<ReturnType<typeof fetchPublicCms>>, slug: string) {
  const clean = toSlug(decodeURIComponent(slug));
  return cms.sectors.find(
    (s) =>
      toSlug(s.slug) === clean ||
      toSlug(s.title) === clean ||
      s.id.toLowerCase() === clean,
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const [{ slug }, cms] = await Promise.all([params, fetchPublicCms()]);
  const sector = findSector(cms, slug);
  if (!sector) return { title: "Sector Not Found" };
  const origin = getSiteOrigin();
  return {
    title: `${sector.title} | Sectors We Serve`,
    description:
      sector.description ||
      sector.subtitle ||
      `Laboratory testing solutions for ${sector.title} by Bostaurus Lab.`,
    alternates: { canonical: `${origin}/sectors/${encodeURIComponent(sector.slug || slug)}` },
  };
}

export default async function SectorDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, cms] = await Promise.all([params, fetchPublicCms()]);
  const sector = findSector(cms, slug);
  if (!sector) notFound();

  const words = `${sector.title} ${sector.subtitle ?? ""}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  const matchedTests = cms.catalogue.tests
    .filter((t) =>
      words.some((w) => `${t.name} ${t.category.name} ${t.code}`.toLowerCase().includes(w)),
    )
    .slice(0, 6);

  const testsToShow = matchedTests.length > 0 ? matchedTests : cms.catalogue.tests.slice(0, 6);
  const otherSectors = cms.sectors.filter((s) => s.id !== sector.id).slice(0, 3);

  return (
    <main>
      <PageBanner
        title={sector.title}
        subtitle={
          sector.subtitle ||
          "Specialized agricultural and nutritional laboratory testing solutions."
        }
        image={sector.imageUrl || cms.settings.sectorsBannerImageUrl || "/images/figma/sectors-hero.png"}
        active={sector.title}
      />

      <section className="content-section shell">
        <div style={{ marginBottom: 18 }}>
          <Link href="/sectors" style={{ color: "var(--blue)", fontWeight: 700, fontSize: 14 }}>
            ← All Sectors We Serve
          </Link>
        </div>

        <div className="detail-grid-2">
          <div className="detail-info-card">
            <span className="portal-eyebrow">SECTOR OVERVIEW</span>
            <h2 style={{ margin: 0 }}>{sector.title} Testing Solutions</h2>
            <p style={{ margin: 0, lineHeight: 1.75 }}>
              {sector.description ||
                sector.subtitle ||
                `Bostaurus Lab supports ${sector.title} operations with accurate, reproducible sample analysis, clear collection guidelines, and verifiable digital reports.`}
            </p>
            <div className="inline-actions">
              <Link className="primary-button" href="/services">
                Book a Test
              </Link>
              <Link className="outline-button" href="/serviceability">
                Check Pickup Serviceability
              </Link>
              <Link className="outline-button" href={`/contact?subject=${encodeURIComponent(sector.title)}`}>
                Talk to Our Lab Team
              </Link>
            </div>
          </div>

          <div className="detail-info-card">
            <div style={{ position: "relative", width: "100%", height: 240, borderRadius: 14, overflow: "hidden" }}>
              <Image
                src={sector.imageUrl || "/images/figma/crop.png"}
                alt={sector.title}
                fill
                sizes="(max-width: 760px) 100vw, 40vw"
                style={{ objectFit: "cover" }}
              />
            </div>
          </div>
        </div>

        {testsToShow.length > 0 && (
          <div style={{ marginTop: 38 }}>
            <h2>
              {matchedTests.length > 0
                ? `Recommended Tests for ${sector.title}`
                : "Popular Laboratory Tests"}
            </h2>
            <div className="test-list" style={{ marginTop: 14 }}>
              {testsToShow.map((t) => {
                const ver = resolveTestVersion(t);
                return (
                  <article key={t.id}>
                    <span className="round-icon">
                      <Icon name="beaker" size={20} />
                    </span>
                    <span>
                      <strong>{t.name}</strong>
                      <small>
                        {t.category.name}
                        {ver?.sampleType?.name ? ` · ${ver.sampleType.name}` : ""}
                        {t.currentPrice
                          ? ` · ${t.currentPrice.currency} ${t.currentPrice.amount}`
                          : ""}
                      </small>
                    </span>
                    <div className="inline-actions">
                      <CatalogueActionButton
                        entry={{
                          kind: "test",
                          id: t.id,
                          code: t.code,
                          name: t.name,
                          categoryOrSummary: ver?.sampleType?.name
                            ? `${t.category.name} · ${ver.sampleType.name}`
                            : t.category.name,
                          amount: t.currentPrice?.amount ?? null,
                          currency: t.currentPrice?.currency ?? "INR",
                        }}
                      />
                      <Link
                        className="view-detail-btn"
                        href={`/services/${encodeURIComponent(toSlug(t.code))}`}
                      >
                        Details <Icon name="arrow" size={16} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {otherSectors.length > 0 && (
          <div style={{ marginTop: 42 }}>
            <h2>Other Sectors We Serve</h2>
            <div className="sector-card-grid" style={{ paddingInline: 0, marginTop: 14 }}>
              {otherSectors.map((other) => (
                <article key={other.id}>
                  <Link
                    href={`/sectors/${encodeURIComponent(other.slug || toSlug(other.title))}`}
                    className="sector-card-link"
                  >
                    <div>
                      <Image
                        src={other.imageUrl || "/images/figma/crop.png"}
                        alt={other.title}
                        fill
                        sizes="(max-width: 760px) 100vw, 30vw"
                      />
                    </div>
                    <h2>{other.title}</h2>
                    <p>{other.subtitle || other.description || "Specialized diagnostic testing"}</p>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
