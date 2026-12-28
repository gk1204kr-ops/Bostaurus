import { z } from "zod";
import { AppError } from "@/server/api/errors";

export const CMS_PAGE_KEYS = [
  "home",
  "about",
  "services",
  "contact",
  "sectors",
  "certifications",
  "blog",
  "news",
  "resources",
  "faq",
  "privacy",
  "terms",
] as const;

export type CmsPageKey = (typeof CMS_PAGE_KEYS)[number];
export const cmsPageKeySchema = z.enum(CMS_PAGE_KEYS);

export const CMS_SECTION_TYPES = [
  "TITLE_IMAGE",
  "TITLE_DESC_IMAGE",
  "BANNER_CTA",
  "IMAGE_GALLERY",
  "SERVICE_CARDS",
  "FEATURE_GRID",
  "TEXT_IMAGE_SPLIT",
  "CUSTOM_CONTENT",
] as const;

export type CmsSectionType = (typeof CMS_SECTION_TYPES)[number];
export const cmsSectionTypeSchema = z.enum(CMS_SECTION_TYPES);

export const IMAGE_REQUIRED_SECTION_TYPES = new Set<CmsSectionType>([
  "TITLE_IMAGE",
  "TITLE_DESC_IMAGE",
  "BANNER_CTA",
  "TEXT_IMAGE_SPLIT",
]);

export const CMS_PAGE_DEFAULTS: Record<
  CmsPageKey,
  { label: string; routePath: string; metaTitle: string; metaDescription: string }
> = {
  home: {
    label: "Home Page",
    routePath: "/",
    metaTitle: "Bostaurus Lab | Agricultural Laboratory Testing & Sample Management",
    metaDescription:
      "Reliable agricultural laboratory testing for animal feed, soil, water, plants and more with digital pickup tracking and verified PDF reports.",
  },
  about: {
    label: "About Us Page",
    routePath: "/about",
    metaTitle: "About Us | Bostaurus Lab",
    metaDescription:
      "Learn about Bostaurus Lab, our scientific mission, analytical standards, and agricultural testing infrastructure.",
  },
  services: {
    label: "Services Page",
    routePath: "/services",
    metaTitle: "Testing Services & Catalogue | Bostaurus Lab",
    metaDescription:
      "Browse Bostaurus Lab agricultural test categories, turnaround times, parameters, pricing, and bundled packages.",
  },
  contact: {
    label: "Contact Us Page",
    routePath: "/contact",
    metaTitle: "Contact Us | Bostaurus Lab",
    metaDescription:
      "Contact Bostaurus Lab for sample pickup, custom analytical testing, farm contracts, and support.",
  },
  sectors: {
    label: "Sectors We Serve",
    routePath: "/sectors",
    metaTitle: "Sectors We Serve | Bostaurus Lab",
    metaDescription:
      "Diagnostic testing solutions for dairy farms, animal feed manufacturers, crop agriculture, and livestock producers.",
  },
  certifications: {
    label: "Certifications Page",
    routePath: "/certifications",
    metaTitle: "Quality Certifications & Standards | Bostaurus Lab",
    metaDescription:
      "Explore Bostaurus Lab ISO-aligned QA workflows, analytical quality controls, and verification standards.",
  },
  blog: {
    label: "Blog Page",
    routePath: "/blog",
    metaTitle: "Scientific Blog & Guides | Bostaurus Lab",
    metaDescription:
      "Expert agricultural diagnostics articles, soil nutrition guidance, and feed testing insights.",
  },
  news: {
    label: "News Page",
    routePath: "/news",
    metaTitle: "News & Announcements | Bostaurus Lab",
    metaDescription:
      "Latest laboratory expansions, research milestones, and announcements from Bostaurus Lab.",
  },
  resources: {
    label: "Resources & Downloads",
    routePath: "/resources",
    metaTitle: "Sampling Guides & Resources | Bostaurus Lab",
    metaDescription:
      "Download specimen collection instructions, packaging SOPs, and reference guides.",
  },
  faq: {
    label: "FAQs Page",
    routePath: "/faq",
    metaTitle: "Frequently Asked Questions | Bostaurus Lab",
    metaDescription:
      "Answers to common questions about bookings, sample pickup, turnaround times, and laboratory reports.",
  },
  privacy: {
    label: "Privacy Policy",
    routePath: "/privacy",
    metaTitle: "Privacy Policy | Bostaurus Lab",
    metaDescription:
      "How Bostaurus Lab protects customer data, sample metadata, and verified digital test reports.",
  },
  terms: {
    label: "Terms & Conditions",
    routePath: "/terms",
    metaTitle: "Terms & Conditions | Bostaurus Lab",
    metaDescription:
      "Terms and conditions governing sample collection, laboratory testing, payments, and report issuance.",
  },
};

function hasUnsafeMarkup(value: string): boolean {
  return /<\s*(script|iframe|object|embed|style|link|meta)|javascript:|on[a-z]+\s*=/i.test(value);
}

const safeText = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !hasUnsafeMarkup(v), "Unsafe HTML or script markup is not allowed.");

const optionalSafeText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length ? v : null))
    .refine((v) => v === null || !hasUnsafeMarkup(v), "Unsafe HTML or script markup is not allowed.");

function isSafeHref(value: string): boolean {
  const v = value.trim();
  if (!v || /\s/.test(v) || hasUnsafeMarkup(v)) return false;
  if (v.startsWith("/")) return !v.startsWith("//");
  try {
    const parsed = new URL(v);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isSafeImage(value: string): boolean {
  const v = value.trim();
  if (!v || hasUnsafeMarkup(v)) return false;
  if (v.startsWith("data:image/")) return true;
  return isSafeHref(v);
}

const optionalHref = z
  .string()
  .trim()
  .max(300)
  .optional()
  .nullable()
  .transform((v) => (v && v.length ? v : null))
  .refine((v) => v === null || isSafeHref(v), "Enter a valid https:// URL or /site-path.");

const optionalImage = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v && v.length ? v : null))
  .refine((v) => v === null || isSafeImage(v), "Enter a valid image URL or uploaded image path.");

export const cmsSectionItemSchema = z.object({
  title: z.string().trim().max(140).optional().default(""),
  description: z.string().trim().max(400).optional().default(""),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .refine((v) => !v || isSafeImage(v), "Enter a valid image URL."),
  imageAlt: z
    .string()
    .trim()
    .max(180)
    .optional()
    .default("")
    .refine((v) => !hasUnsafeMarkup(v), "Unsafe markup is not allowed."),
  badge: z.string().trim().max(40).optional().default(""),
  ctaLabel: z.string().trim().max(60).optional().default(""),
  ctaHref: z
    .string()
    .trim()
    .max(240)
    .optional()
    .default("")
    .refine((v) => !v || isSafeHref(v), "Enter a valid URL or /path."),
});

export const cmsPageSeoSchema = z.object({
  metaTitle: safeText(120, 3),
  metaDescription: safeText(320, 10),
  canonicalPath: optionalHref,
  ogTitle: optionalSafeText(120),
  ogDescription: optionalSafeText(320),
  ogImageUrl: optionalImage,
  keywords: optionalSafeText(300),
  noIndex: z.boolean().default(false),
});

export const cmsPageSectionInputSchema = z.object({
  sectionType: cmsSectionTypeSchema,
  title: safeText(160, 2),
  subtitle: optionalSafeText(260),
  description: optionalSafeText(4000),
  imageUrl: optionalImage,
  imageAlt: optionalSafeText(180),
  ctaLabel: optionalSafeText(60),
  ctaHref: optionalHref,
  layoutVariant: z.enum(["IMAGE_LEFT", "IMAGE_RIGHT", "CENTERED", "GRID_3"]).default("IMAGE_RIGHT"),
  items: z.array(cmsSectionItemSchema).max(16).default([]),
  isEnabled: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(9999).optional(),
  publishNow: z.boolean().optional().default(false),
});

export const cmsPageSectionPatchSchema = cmsPageSectionInputSchema.partial();

export const cmsReorderSchema = z.object({
  sectionIds: z.array(z.string().trim().min(1).max(100)).min(1).max(100),
});

export function validateSectionContentRequirements(input: {
  sectionType: CmsSectionType;
  title: string;
  imageUrl: string | null;
  imageAlt: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  items: Array<z.infer<typeof cmsSectionItemSchema>>;
}) {
  const fields: Record<string, string[]> = {};

  if (IMAGE_REQUIRED_SECTION_TYPES.has(input.sectionType)) {
    if (!input.imageUrl) {
      fields.imageUrl = ["This section type requires an uploaded image or valid image URL."];
    }
    if (!input.imageAlt) {
      fields.imageAlt = ["Provide descriptive alt text for the mandatory section image."];
    }
  }
  if (input.imageUrl && !input.imageAlt) {
    fields.imageAlt = ["Provide descriptive alt text when an image is included."];
  }
  if (input.sectionType === "BANNER_CTA") {
    if ((input.ctaLabel && !input.ctaHref) || (!input.ctaLabel && input.ctaHref)) {
      fields.ctaHref = ["Banner CTA requires both button label and target link."];
    }
  }
  if (input.sectionType === "IMAGE_GALLERY") {
    if (input.items.length === 0) {
      fields.items = ["Add at least one gallery image before saving or publishing."];
    } else if (input.items.some((item) => !item.imageUrl || !item.imageAlt)) {
      fields.items = ["Every gallery item requires both a valid image URL and alt text."];
    }
  }
  if (input.sectionType === "SERVICE_CARDS" || input.sectionType === "FEATURE_GRID") {
    if (input.items.length === 0) {
      fields.items = ["Add at least one card item before saving or publishing."];
    } else if (input.items.some((item) => !item.title.trim())) {
      fields.items = ["Every card item requires a title."];
    } else if (input.items.some((item) => item.imageUrl && !item.imageAlt.trim())) {
      fields.items = ["Gallery/card items with images must include alt text."];
    }
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError("VALIDATION_ERROR", fields);
  }
}
