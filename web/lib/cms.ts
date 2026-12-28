export interface CmsSiteSettings {
  brandName: string;
  brandTagline: string;
  footerTagline: string;
  logoUrl: string;
  phone: string;
  email: string;
  address: string;
  platformUrl: string;
  copyrightText: string;
  privacyPolicyTitle: string;
  privacyPolicyBody: string;
  termsTitle: string;
  termsBody: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  aboutStoryTitle: string;
  aboutStoryBody: string;
  aboutStoryImageUrl: string;
  aboutMissionTitle: string;
  aboutMissionBody: string;
  aboutVisionTitle: string;
  aboutVisionBody: string;
  homeServicesTitle?: string;
  homeServicesSubtitle?: string;
  homeProcessTitle?: string;
  homeProcessSubtitle?: string;
  processImageUrl?: string;
  homeIndustriesTitle?: string;
  homeIndustriesSubtitle?: string;
  servicesBannerTitle?: string;
  servicesBannerSubtitle?: string;
  servicesBannerImageUrl?: string;
  customTestTitle?: string;
  customTestSubtitle?: string;
  sectorsBannerTitle?: string;
  sectorsBannerSubtitle?: string;
  sectorsBannerImageUrl?: string;
  certificationsBannerTitle?: string;
  certificationsBannerSubtitle?: string;
  certificationsBannerImageUrl?: string;
  blogBannerTitle?: string;
  blogBannerSubtitle?: string;
  blogBannerImageUrl?: string;
  newsBannerTitle?: string;
  newsBannerSubtitle?: string;
  newsBannerImageUrl?: string;
  resourcesBannerTitle?: string;
  resourcesBannerSubtitle?: string;
  resourcesBannerImageUrl?: string;
  contactBannerTitle?: string;
  contactBannerSubtitle?: string;
  contactBannerImageUrl?: string;
  contactIntroTitle?: string;
  contactIntroBody?: string;
}

export interface CmsBanner {
  id: string;
  title: string;
  subtitle: string;
  badge: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  targetSurface: string;
}

export interface CmsSection {
  id: string;
  kind: "BENEFIT" | "PROCESS_STEP" | "WHY_CHOOSE" | "STAT" | "SERVICE_HIGHLIGHT";
  title: string;
  subtitle: string | null;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
}

export interface CmsSector {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  featuredOnHome: boolean;
}

export interface CmsBlogPost {
  id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  content: string;
  coverImageUrl: string | null;
  authorName: string;
  publishedDate: string;
  readTime: string;
  featuredOnHome: boolean;
}

export interface CmsNewsArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  coverImageUrl: string | null;
  publishedDate: string;
  readTime: string;
}

export interface CmsResource {
  id: string;
  title: string;
  description: string;
  category: string;
  fileType: string;
  fileSize: string;
  downloadUrl: string | null;
  isFeatured: boolean;
}

export interface CmsCertification {
  id: string;
  title: string;
  tabGroup: "PLANS" | "RESOURCES" | "DOWNLOADS";
  summary: string;
  details: string | null;
  badge: string | null;
  documentUrl: string | null;
}

export interface CmsFaq {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export interface PublicTestVersion {
  id: string;
  versionNumber: number;
  description: string | null;
  sampleType: { code: string; name: string; defaultUnit: string | null };
  sampleQuantity: string | null;
  sampleQuantityUnit: string | null;
  customerInstructions: string | null;
  turnaroundHours: number | null;
  methodReference: string | null;
  parameters: Array<{
    code: string;
    name: string;
    unit: string | null;
    resultType: string;
  }>;
}

export interface PublicTestItem {
  id: string;
  code: string;
  name: string;
  imageUrl: string | null;
  category: { id: string; code: string; name: string; description?: string | null };
  currentVersion?: PublicTestVersion | null;
  versions?: PublicTestVersion[];
  currentPrice: { amount: string; currency: string } | null;
}

export function resolveTestVersion(test: PublicTestItem): PublicTestVersion | null {
  return test.currentVersion ?? test.versions?.[0] ?? null;
}

export interface PublicPackageItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  tests: Array<{ id: string; code: string; name: string }>;
  currentPrice: { amount: string; currency: string } | null;
}

export interface CmsPageConfig {
  pageKey: string;
  label: string;
  routePath: string;
  metaTitle: string;
  metaDescription: string;
  canonicalPath: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
  keywords: string | null;
  noIndex: boolean;
}

export interface CmsPublishedSectionItem {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  badge: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface CmsPublishedSection {
  id: string;
  pageKey: string;
  displayOrder: number;
  sectionType:
    | "TITLE_IMAGE"
    | "TITLE_DESC_IMAGE"
    | "BANNER_CTA"
    | "IMAGE_GALLERY"
    | "SERVICE_CARDS"
    | "FEATURE_GRID"
    | "TEXT_IMAGE_SPLIT"
    | "CUSTOM_CONTENT";
  title: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  layoutVariant: string | null;
  items: CmsPublishedSectionItem[];
}

export interface CmsBundle {
  settings: CmsSiteSettings;
  banners: CmsBanner[];
  sections: CmsSection[];
  sectors: CmsSector[];
  blogPosts: CmsBlogPost[];
  newsArticles: CmsNewsArticle[];
  resources: CmsResource[];
  certifications: CmsCertification[];
  faqs: CmsFaq[];
  catalogue: {
    categories: Array<{ id: string; code: string; name: string; description: string | null }>;
    tests: PublicTestItem[];
    packages: PublicPackageItem[];
  };
  pageConfigs?: Record<string, CmsPageConfig>;
  pageSections?: Record<string, CmsPublishedSection[]>;
}

export function getPlatformBaseUrl() {
  return (
    process.env.PLATFORM_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_PLATFORM_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

const FALLBACK_BUNDLE: CmsBundle = {
  settings: {
    brandName: "BOSTAURUS LAB",
    brandTagline: "ADVANCED AGRICULTURAL TESTING SOLUTIONS",
    footerTagline: "Better Testing. Healthier Farms. A Brighter Future.",
    logoUrl: "/brand/bostaurus-mark.png",
    phone: "+91 98765 43210",
    email: "info@bostauruslab.com",
    address: "Lucknow, Uttar Pradesh",
    platformUrl: getPlatformBaseUrl(),
    copyrightText: "Bostaurus Lab. All Rights Reserved.",
    privacyPolicyTitle: "Privacy Policy",
    privacyPolicyBody:
      "Bostaurus Lab collects customer contact, sample, and diagnostic metadata strictly to process bookings, manage sample logistics, verify laboratory results, and publish authorized test reports.",
    termsTitle: "Terms & Conditions",
    termsBody:
      "All laboratory testing bookings are subject to regional serviceability, proper sample collection instructions, and payment verification.",
    heroEyebrow: "AGRICULTURAL TESTING LABORATORY",
    heroTitle: "Advanced Testing for Better Quality & Smarter Decisions",
    heroSubtitle:
      "Reliable laboratory testing for animal feed, soil, water, plants and more. Helping you ensure quality, productivity and a sustainable future.",
    heroImageUrl: "/images/figma/home-hero.png",
    heroCtaLabel: "Explore Testing Services",
    heroCtaHref: "/services",
    aboutStoryTitle: "Our Story",
    aboutStoryBody:
      "Bostaurus Lab is an agricultural laboratory platform connecting commercial testing for animal feed, soil, water, plants and more.",
    aboutStoryImageUrl: "/images/figma/about-story.png",
    aboutMissionTitle: "Our Mission",
    aboutMissionBody:
      "Deliver accurate, reliable and timely testing services through a clear digital experience.",
    aboutVisionTitle: "Our Vision",
    aboutVisionBody:
      "Support better agricultural decisions through accessible laboratory testing and traceable results.",
  },
  banners: [],
  sections: [
    { id: "b1", kind: "BENEFIT", title: "Accurate Results", subtitle: "Trusted & reliable", description: null, icon: "check", imageUrl: null },
    { id: "b2", kind: "BENEFIT", title: "Advanced Technology", subtitle: "Modern lab equipment", description: null, icon: "microscope", imageUrl: null },
    { id: "b3", kind: "BENEFIT", title: "Expert Team", subtitle: "Skilled professionals", description: null, icon: "shield", imageUrl: null },
    { id: "b4", kind: "BENEFIT", title: "Fast Turnaround", subtitle: "Timely reports", description: null, icon: "clock", imageUrl: null },
    { id: "s1", kind: "PROCESS_STEP", title: "1. Book a Test", subtitle: "Select the test and submit your sample details in the app.", description: null, icon: "beaker", imageUrl: null },
    { id: "s2", kind: "PROCESS_STEP", title: "2. Sample Collection", subtitle: "We collect or you send the sample.", description: null, icon: "package", imageUrl: null },
    { id: "s3", kind: "PROCESS_STEP", title: "3. Laboratory Testing", subtitle: "Advanced analysis and quality checks.", description: null, icon: "microscope", imageUrl: null },
    { id: "s4", kind: "PROCESS_STEP", title: "4. Get Report", subtitle: "Download your digital report online.", description: null, icon: "document", imageUrl: null },
    { id: "w1", kind: "WHY_CHOOSE", title: "Accurate & reliable results", subtitle: null, description: null, icon: "check", imageUrl: null },
    { id: "w2", kind: "WHY_CHOOSE", title: "Modern laboratory & equipment", subtitle: null, description: null, icon: "check", imageUrl: null },
    { id: "w3", kind: "WHY_CHOOSE", title: "Experienced scientific team", subtitle: null, description: null, icon: "check", imageUrl: null },
    { id: "w4", kind: "WHY_CHOOSE", title: "Fast & transparent reporting", subtitle: null, description: null, icon: "check", imageUrl: null },
    { id: "st1", kind: "STAT", title: "Connected", subtitle: "Sample Workflow", description: null, icon: "truck", imageUrl: null },
    { id: "st2", kind: "STAT", title: "Digital", subtitle: "Verified Reports", description: null, icon: "document", imageUrl: null },
    { id: "st3", kind: "STAT", title: "Secure", subtitle: "Role-Based Access", description: null, icon: "shield", imageUrl: null },
  ],
  sectors: [
    { id: "sec1", slug: "animal-feed-nutrition", title: "Animal Feed & Nutrition", subtitle: "Feed quality & safety", description: null, imageUrl: "/images/figma/feed.png", featuredOnHome: true },
    { id: "sec2", slug: "agriculture", title: "Agriculture", subtitle: "Soil, plant & crop health", description: null, imageUrl: "/images/figma/crop.png", featuredOnHome: true },
    { id: "sec3", slug: "dairy", title: "Dairy", subtitle: "Milk & dairy products", description: null, imageUrl: "/images/figma/services-hero.png", featuredOnHome: true },
    { id: "sec4", slug: "livestock", title: "Livestock", subtitle: "Animal health & nutrition", description: null, imageUrl: "/images/figma/cows.png", featuredOnHome: true },
  ],
  blogPosts: [],
  newsArticles: [],
  resources: [],
  certifications: [],
  faqs: [],
  catalogue: { categories: [], tests: [], packages: [] },
  pageConfigs: {},
  pageSections: {},
};

export async function fetchPublicCms(): Promise<CmsBundle> {
  const baseUrl = getPlatformBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/api/v1/public/cms?surface=WEB`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return FALLBACK_BUNDLE;
    const json = (await res.json()) as { success?: boolean; data?: CmsBundle };
    if (json.success && json.data) {
      const apiPlatformUrl = json.data.settings.platformUrl?.trim() ?? "";
      const effectivePlatformUrl =
        !apiPlatformUrl || (apiPlatformUrl.includes("localhost") && !baseUrl.includes("localhost"))
          ? baseUrl
          : apiPlatformUrl;
      return {
        ...json.data,
        settings: {
          ...json.data.settings,
          platformUrl: effectivePlatformUrl,
        },
      };
    }
    return FALLBACK_BUNDLE;
  } catch {
    return FALLBACK_BUNDLE;
  }
}

export async function fetchPublicBlog(slug: string): Promise<CmsBlogPost | null> {
  const baseUrl = getPlatformBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/api/v1/public/blog/${encodeURIComponent(slug)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: CmsBlogPost };
    return json.success && json.data ? json.data : null;
  } catch {
    return null;
  }
}

export async function fetchPublicNews(slug: string): Promise<CmsNewsArticle | null> {
  const baseUrl = getPlatformBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/api/v1/public/news/${encodeURIComponent(slug)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: CmsNewsArticle };
    return json.success && json.data ? json.data : null;
  } catch {
    return null;
  }
}
