import Image from "next/image";
import Link from "next/link";
import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";
import { toSlug } from "@/lib/slugs";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "sectors",
    "Sectors We Serve",
    "Agricultural, dairy, livestock, feed, and processing sectors supported by Bostaurus Lab.",
    "/sectors",
  );
}

export default async function SectorsPage() {
  const cms = await fetchPublicCms();

  return (
    <main>
      <PageBanner
        title={cms.settings.sectorsBannerTitle || "Sectors We Serve"}
        subtitle={
          cms.settings.sectorsBannerSubtitle ||
          "Supporting every stage of agriculture and food production with trusted testing solutions."
        }
        image={cms.settings.sectorsBannerImageUrl || "/images/figma/sectors-hero.png"}
        active="Sectors We Serve"
      />
      <section className="content-section shell">
        <div className="sector-card-grid">
          {cms.sectors.map((sector) => (
            <article key={sector.id}>
              <Link
                href={`/sectors/${encodeURIComponent(sector.slug || toSlug(sector.title))}`}
                className="sector-card-link"
              >
                <div>
                  <Image
                    src={sector.imageUrl || "/images/figma/crop.png"}
                    alt={sector.title}
                    fill
                    sizes="(max-width: 760px) 100vw, 30vw"
                  />
                </div>
                <h2>{sector.title}</h2>
                <p>{sector.subtitle || sector.description || "Specialized diagnostic testing"}</p>
              </Link>
            </article>
          ))}
        </div>
      </section>
      <DynamicPageSections sections={cms.pageSections?.sectors} />
    </main>
  );
}
