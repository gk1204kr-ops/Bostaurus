import type { Metadata } from "next";
import { BlogGrid } from "@/components/blog-grid";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicCms } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Blog",
  description: "Expert agricultural diagnostics insights, industry trends, and sampling guides.",
};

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
    </main>
  );
}
