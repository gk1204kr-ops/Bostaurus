import type { Metadata } from "next";
import { PageBanner } from "@/components/page-banner";
import { ResourceTabs } from "@/components/resource-tabs";
import { fetchPublicCms } from "@/lib/cms";

export const metadata: Metadata = {
  title: "News & Resources",
  description: "Latest Bostaurus Lab updates, announcements, and sampling resources.",
};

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
    </main>
  );
}
