import { BlogGrid } from "@/components/blog-grid";
import { DynamicPageSections } from "@/components/dynamic-page-sections";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const cms = await fetchPublicCms();
  return buildPageMetadata(
    cms,
    "blog",
    "Blog",
    "Expert agricultural diagnostics insights, industry trends, and sampling guides.",
    "/blog",
  );
}

export default async function BlogPage() {
  const cms = await fetchPublicCms();

  return (
    <main>
      <PageBanner
        title={cms.settings.blogBannerTitle || "Blog"}
        subtitle={
          cms.settings.blogBannerSubtitle ||
          "Expert insights, industry trends and useful tips for a healthier tomorrow."
        }
        image={cms.settings.blogBannerImageUrl || "/images/figma/blog-hero.png"}
        active="Blog"
      />
      <section className="content-section shell">
        <BlogGrid posts={cms.blogPosts} />
      </section>
      <DynamicPageSections sections={cms.pageSections?.blog} />
    </main>
  );
}
