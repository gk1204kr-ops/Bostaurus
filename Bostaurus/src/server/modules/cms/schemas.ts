import { z } from "zod";

const trimmed = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length ? v : null));

export const cmsResourceKindSchema = z.enum([
  "banners",
  "sections",
  "sectors",
  "blogs",
  "news",
  "resources",
  "certifications",
  "faqs",
]);

export type CmsResourceKind = z.infer<typeof cmsResourceKindSchema>;

export const cmsSiteSettingsSchema = z.object({
  brandName: trimmed(80),
  brandTagline: trimmed(160),
  footerTagline: trimmed(200),
  logoUrl: trimmed(500),
  phone: trimmed(40),
  email: z.string().trim().email().max(120),
  address: trimmed(240),
  platformUrl: trimmed(300),
  copyrightText: trimmed(160),
  privacyPolicyTitle: trimmed(120),
  privacyPolicyBody: trimmed(6000),
  termsTitle: trimmed(120),
  termsBody: trimmed(6000),
  heroEyebrow: trimmed(100),
  heroTitle: trimmed(200),
  heroSubtitle: trimmed(500),
  heroImageUrl: trimmed(500),
  heroCtaLabel: trimmed(60),
  heroCtaHref: trimmed(240),
  aboutStoryTitle: trimmed(120),
  aboutStoryBody: trimmed(4000),
  aboutStoryImageUrl: trimmed(500),
  aboutMissionTitle: trimmed(120),
  aboutMissionBody: trimmed(1000),
  aboutVisionTitle: trimmed(120),
  aboutVisionBody: trimmed(1000),
  homeServicesTitle: optionalText(160),
  homeServicesSubtitle: optionalText(300),
  homeProcessTitle: optionalText(160),
  homeProcessSubtitle: optionalText(300),
  processImageUrl: optionalText(500),
  homeIndustriesTitle: optionalText(160),
  homeIndustriesSubtitle: optionalText(300),
  servicesBannerTitle: optionalText(160),
  servicesBannerSubtitle: optionalText(300),
  servicesBannerImageUrl: optionalText(500),
  customTestTitle: optionalText(160),
  customTestSubtitle: optionalText(300),
  sectorsBannerTitle: optionalText(160),
  sectorsBannerSubtitle: optionalText(300),
  sectorsBannerImageUrl: optionalText(500),
  certificationsBannerTitle: optionalText(160),
  certificationsBannerSubtitle: optionalText(300),
  certificationsBannerImageUrl: optionalText(500),
  blogBannerTitle: optionalText(160),
  blogBannerSubtitle: optionalText(300),
  blogBannerImageUrl: optionalText(500),
  newsBannerTitle: optionalText(160),
  newsBannerSubtitle: optionalText(300),
  newsBannerImageUrl: optionalText(500),
  resourcesBannerTitle: optionalText(160),
  resourcesBannerSubtitle: optionalText(300),
  resourcesBannerImageUrl: optionalText(500),
  contactBannerTitle: optionalText(160),
  contactBannerSubtitle: optionalText(300),
  contactBannerImageUrl: optionalText(500),
  contactIntroTitle: optionalText(160),
  contactIntroBody: optionalText(400),
});

export const cmsBannerSchema = z.object({
  title: trimmed(140),
  subtitle: trimmed(320),
  badge: optionalText(40),
  imageUrl: trimmed(500),
  ctaLabel: optionalText(60),
  ctaHref: optionalText(240),
  targetSurface: z.enum(["WEB", "MOBILE", "BOTH"]).default("BOTH"),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const cmsSectionSchema = z.object({
  kind: z.enum(["BENEFIT", "PROCESS_STEP", "WHY_CHOOSE", "STAT", "SERVICE_HIGHLIGHT"]),
  title: trimmed(140),
  subtitle: optionalText(240),
  description: optionalText(600),
  icon: optionalText(40),
  imageUrl: optionalText(500),
  ctaLabel: optionalText(60),
  ctaHref: optionalText(240),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const cmsSectorSchema = z.object({
  slug: trimmed(120).regex(/^[a-z0-9-]+$/),
  title: trimmed(120),
  subtitle: optionalText(200),
  description: optionalText(1000),
  imageUrl: optionalText(500),
  featuredOnHome: z.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const cmsBlogPostSchema = z.object({
  slug: trimmed(160).regex(/^[a-z0-9-]+$/),
  category: trimmed(60),
  title: trimmed(200),
  summary: trimmed(400),
  content: trimmed(16000),
  coverImageUrl: optionalText(500),
  authorName: trimmed(100).default("Bostaurus Scientific Team"),
  publishedDate: trimmed(40),
  readTime: trimmed(40).default("5 min read"),
  featuredOnHome: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const cmsNewsArticleSchema = z.object({
  slug: trimmed(160).regex(/^[a-z0-9-]+$/),
  title: trimmed(200),
  summary: trimmed(400),
  content: trimmed(16000),
  coverImageUrl: optionalText(500),
  publishedDate: trimmed(40),
  readTime: trimmed(40).default("4 min read"),
  isPublished: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const cmsResourceSchema = z.object({
  title: trimmed(160),
  description: trimmed(600),
  category: trimmed(60).default("Resources"),
  fileType: trimmed(20).default("PDF"),
  fileSize: trimmed(30).default("1.0 MB"),
  downloadUrl: optionalText(500),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const cmsCertificationSchema = z.object({
  title: trimmed(140),
  tabGroup: z.enum(["PLANS", "RESOURCES", "DOWNLOADS"]).default("PLANS"),
  summary: trimmed(400),
  details: optionalText(2000),
  badge: optionalText(60),
  documentUrl: optionalText(500),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const cmsFaqSchema = z.object({
  question: trimmed(300),
  answer: trimmed(2500),
  category: trimmed(60).default("General"),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const publicEnquirySchema = z.object({
  name: trimmed(120),
  email: z.string().trim().email().max(150),
  phone: optionalText(24),
  subject: optionalText(160),
  message: trimmed(3000),
  source: z
    .enum(["WEB_CONTACT", "CUSTOM_TEST", "RESOURCE_REQUEST", "MOBILE"])
    .default("WEB_CONTACT"),
});

export const cmsEnquiryStatusSchema = z.object({
  status: z.enum(["NEW", "IN_REVIEW", "RESOLVED"]),
  notes: optionalText(1000),
});

export const cmsListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional(),
  status: z.string().trim().max(40).optional(),
});
