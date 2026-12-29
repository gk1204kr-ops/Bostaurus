import { z } from "zod";

const trimmed = (max: number, min = 1) => z.string().trim().min(min).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length ? v : null));

function isSafeHrefOrPath(value: string): boolean {
  const trimmedValue = value.trim();
  if (!trimmedValue || /\s/.test(trimmedValue)) return false;
  if (trimmedValue.startsWith("/")) return !trimmedValue.startsWith("//");
  try {
    const parsed = new URL(trimmedValue);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isSafeImageSrc(value: string): boolean {
  const trimmedValue = value.trim();
  if (trimmedValue.startsWith("data:image/")) return true;
  return isSafeHrefOrPath(trimmedValue);
}

function isValidPhone(value: string): boolean {
  const trimmedValue = value.trim();
  if (!/^\+?[0-9][0-9\s\-().]{6,23}$/.test(trimmedValue)) return false;
  const digits = trimmedValue.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

const hrefSchema = (max: number) =>
  trimmed(max).refine(isSafeHrefOrPath, "Enter a valid URL (https://...) or site path (/...).");
const optionalHrefSchema = (max: number) =>
  optionalText(max).refine(
    (v) => v === null || isSafeHrefOrPath(v),
    "Enter a valid URL (https://...) or site path (/...).",
  );
const imageSrcSchema = (max: number) =>
  trimmed(max).refine(isSafeImageSrc, "Enter a valid image URL or uploaded image path.");
const optionalImageSrcSchema = (max: number) =>
  optionalText(max).refine(
    (v) => v === null || isSafeImageSrc(v),
    "Enter a valid image URL or uploaded image path.",
  );
const phoneSchema = (max: number) =>
  trimmed(max).refine(isValidPhone, "Enter a valid phone number (7-15 digits).");
const optionalPhoneSchema = (max: number) =>
  optionalText(max).refine(
    (v) => v === null || isValidPhone(v),
    "Enter a valid phone number (7-15 digits).",
  );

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
  logoUrl: imageSrcSchema(500),
  phone: phoneSchema(40),
  email: z.string().trim().toLowerCase().email().max(254),
  address: trimmed(240),
  platformUrl: hrefSchema(300),
  copyrightText: trimmed(160),
  privacyPolicyTitle: trimmed(120),
  privacyPolicyBody: trimmed(6000),
  termsTitle: trimmed(120),
  termsBody: trimmed(6000),
  heroEyebrow: trimmed(100),
  heroTitle: trimmed(200),
  heroSubtitle: trimmed(500),
  heroImageUrl: imageSrcSchema(500),
  heroCtaLabel: trimmed(60),
  heroCtaHref: hrefSchema(240),
  aboutStoryTitle: trimmed(120),
  aboutStoryBody: trimmed(4000),
  aboutStoryImageUrl: imageSrcSchema(500),
  aboutMissionTitle: trimmed(120),
  aboutMissionBody: trimmed(1000),
  aboutVisionTitle: trimmed(120),
  aboutVisionBody: trimmed(1000),
  homeServicesTitle: optionalText(160),
  homeServicesSubtitle: optionalText(300),
  homeProcessTitle: optionalText(160),
  homeProcessSubtitle: optionalText(300),
  processImageUrl: optionalImageSrcSchema(500),
  homeIndustriesTitle: optionalText(160),
  homeIndustriesSubtitle: optionalText(300),
  servicesBannerTitle: optionalText(160),
  servicesBannerSubtitle: optionalText(300),
  servicesBannerImageUrl: optionalImageSrcSchema(500),
  customTestTitle: optionalText(160),
  customTestSubtitle: optionalText(300),
  sectorsBannerTitle: optionalText(160),
  sectorsBannerSubtitle: optionalText(300),
  sectorsBannerImageUrl: optionalImageSrcSchema(500),
  certificationsBannerTitle: optionalText(160),
  certificationsBannerSubtitle: optionalText(300),
  certificationsBannerImageUrl: optionalImageSrcSchema(500),
  blogBannerTitle: optionalText(160),
  blogBannerSubtitle: optionalText(300),
  blogBannerImageUrl: optionalImageSrcSchema(500),
  newsBannerTitle: optionalText(160),
  newsBannerSubtitle: optionalText(300),
  newsBannerImageUrl: optionalImageSrcSchema(500),
  resourcesBannerTitle: optionalText(160),
  resourcesBannerSubtitle: optionalText(300),
  resourcesBannerImageUrl: optionalImageSrcSchema(500),
  contactBannerTitle: optionalText(160),
  contactBannerSubtitle: optionalText(300),
  contactBannerImageUrl: optionalImageSrcSchema(500),
  contactIntroTitle: optionalText(160),
  contactIntroBody: optionalText(400),
});

export const cmsSiteSettingsPatchSchema = cmsSiteSettingsSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, "Provide at least one setting field to update.");

export const cmsBannerSchema = z.object({
  title: trimmed(140),
  subtitle: trimmed(320),
  badge: optionalText(40),
  imageUrl: imageSrcSchema(500),
  ctaLabel: optionalText(60),
  ctaHref: optionalHrefSchema(240),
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
  imageUrl: optionalImageSrcSchema(500),
  ctaLabel: optionalText(60),
  ctaHref: optionalHrefSchema(240),
  displayOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const cmsSectorSchema = z.object({
  slug: trimmed(120).regex(/^[a-z0-9-]+$/),
  title: trimmed(120),
  subtitle: optionalText(200),
  description: optionalText(1000),
  imageUrl: optionalImageSrcSchema(500),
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
  coverImageUrl: optionalImageSrcSchema(500),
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
  coverImageUrl: optionalImageSrcSchema(500),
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
  downloadUrl: optionalHrefSchema(500),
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
  documentUrl: optionalHrefSchema(500),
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
  name: trimmed(120, 2),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: optionalPhoneSchema(24),
  subject: optionalText(160).refine(
    (v) => v === null || v.length >= 2,
    "Subject must be at least 2 characters.",
  ),
  message: trimmed(3000, 10),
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
