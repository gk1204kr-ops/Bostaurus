import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { ResourceTabs } from "@/components/resource-tabs";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "news",
    "News & Resources",
    "Latest Bostaurus Lab updates, announcements, and sampling resources.",
    "/news",
  );
}

export default async function NewsPage() {
  const cms = await fetchPublicCms();

  return (
    <main>
      <PageBanner
        title={cms.settings.newsBannerTitle || "News & Resources"}
        subtitle={
          cms.settings.newsBannerSubtitle ||
          "Stay updated with the latest insights, research and industry news."
        }
        image={cms.settings.newsBannerImageUrl || "/images/figma/news-hero.png"}
        active="News & Resources"
      />
      <section className="content-section shell">
        <ResourceTabs news={cms.newsArticles} resources={cms.resources} defaultTab="News" />
      </section>
      <DynamicPageSections sections={cms.pageSections?.news} />
    </main>
  );
}
