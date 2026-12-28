import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/services", "/packages", "/sectors", "/certifications", "/blog", "/news", "/resources", "/faq", "/contact", "/serviceability"],
        disallow: ["/portal/", "/basket", "/checkout", "/api/"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
