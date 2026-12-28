import type { Metadata } from "next";
import type { CmsBundle } from "./cms";

export function getSiteOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://bostaurus-web.vercel.app");
  return raw.replace(/\/+$/, "");
}

export function buildPageMetadata(
  cms: CmsBundle,
  pageKey: string,
  fallbackTitle: string,
  fallbackDescription: string,
  routePath: string,
): Metadata {
  const origin = getSiteOrigin();
  const cfg = cms.pageConfigs?.[pageKey];
  const title = cfg?.metaTitle?.trim() || fallbackTitle;
  const description = cfg?.metaDescription?.trim() || fallbackDescription;
  const canonicalRaw = cfg?.canonicalPath?.trim() || routePath;
  const canonicalUrl = canonicalRaw.startsWith("http")
    ? canonicalRaw
    : `${origin}${canonicalRaw.startsWith("/") ? canonicalRaw : `/${canonicalRaw}`}`;

  const ogImage = cfg?.ogImageUrl?.trim() || cms.settings.heroImageUrl || "/images/figma/home-hero.png";
  const resolvedOgImage = ogImage.startsWith("http") ? ogImage : `${origin}${ogImage.startsWith("/") ? ogImage : `/${ogImage}`}`;

  return {
    title,
    description,
    keywords: cfg?.keywords ? cfg.keywords.split(",").map((k) => k.trim()).filter(Boolean) : undefined,
    alternates: { canonical: canonicalUrl },
    robots: cfg?.noIndex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: cfg?.ogTitle?.trim() || title,
      description: cfg?.ogDescription?.trim() || description,
      url: canonicalUrl,
      siteName: cms.settings.brandName || "Bostaurus Lab",
      type: "website",
      images: [{ url: resolvedOgImage, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title: cfg?.ogTitle?.trim() || title,
      description: cfg?.ogDescription?.trim() || description,
      images: [resolvedOgImage],
    },
  };
}
