import type { MetadataRoute } from "next";
import { fetchPublicCms } from "@/lib/cms";
import { getSiteOrigin } from "@/lib/seo";
import { toSlug } from "@/lib/slugs";

export const dynamic = "force-dynamic";

const STATIC_ROUTES = [
  { path: "/", priority: 1.0, changeFrequency: "daily" as const },
  { path: "/services", priority: 0.9, changeFrequency: "daily" as const },
  { path: "/packages", priority: 0.85, changeFrequency: "weekly" as const },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/contact", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/sectors", priority: 0.7, changeFrequency: "weekly" as const },
  { path: "/certifications", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/blog", priority: 0.75, changeFrequency: "weekly" as const },
  { path: "/news", priority: 0.7, changeFrequency: "weekly" as const },
  { path: "/resources", priority: 0.65, changeFrequency: "monthly" as const },
  { path: "/faq", priority: 0.65, changeFrequency: "monthly" as const },
  { path: "/serviceability", priority: 0.7, changeFrequency: "weekly" as const },
  { path: "/privacy", priority: 0.4, changeFrequency: "yearly" as const },
  { path: "/terms", priority: 0.4, changeFrequency: "yearly" as const },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const cms = await fetchPublicCms();
  const now = new Date();

  const baseEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${origin}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const blogEntries: MetadataRoute.Sitemap = (cms.blogPosts ?? []).map((post) => ({
    url: `${origin}/blog/${encodeURIComponent(post.slug)}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const newsEntries: MetadataRoute.Sitemap = (cms.newsArticles ?? []).map((article) => ({
    url: `${origin}/news/${encodeURIComponent(article.slug)}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const categoryEntries: MetadataRoute.Sitemap = (cms.catalogue?.categories ?? []).map((cat) => ({
    url: `${origin}/services/${encodeURIComponent(toSlug(cat.code || cat.name))}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const sectorEntries: MetadataRoute.Sitemap = (cms.sectors ?? []).map((sec) => ({
    url: `${origin}/sectors/${encodeURIComponent(sec.slug || toSlug(sec.title))}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...baseEntries, ...categoryEntries, ...sectorEntries, ...blogEntries, ...newsEntries];
}
