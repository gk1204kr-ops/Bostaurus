import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { ResourceTabs } from "@/components/resource-tabs";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "resources",
    "Resources & Downloads",
    "Sampling guides, checklists, and downloadable resources from Bostaurus Lab.",
    "/resources",
  );
}

export default async function ResourcesPage() {
  const cms = await fetchPublicCms();

  return (
    <main>
      <PageBanner
        title={cms.settings.resourcesBannerTitle || "Resources"}
        subtitle={
          cms.settings.resourcesBannerSubtitle ||
          "Practical guidance for preparing, sending and understanding agricultural samples."
        }
        image={cms.settings.resourcesBannerImageUrl || "/images/figma/news-hero.png"}
        active="Resources"
      />
      <section className="content-section shell">
        <ResourceTabs news={cms.newsArticles} resources={cms.resources} defaultTab="Resources" />
      </section>
      <DynamicPageSections sections={cms.pageSections?.resources} />
    </main>
  );
}
