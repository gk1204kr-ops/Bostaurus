import { describe, it, expect } from "vitest";
import type { AccessDto } from "@/contracts/access";
import { canSeeAdminPage } from "@/contracts/admin-navigation";
import { authorize, authorizeCms, canAccessCmsPage } from "@/server/authorization/policy";
import {
  cmsPageSectionInputSchema,
  cmsPageSeoSchema,
  validateSectionContentRequirements,
} from "@/server/modules/cms/page-schemas";
import { cmsSiteSettingsPatchSchema } from "@/server/modules/cms/schemas";

const cmsHomeEditor: AccessDto = {
  id: "cms-editor-1",
  name: "Home Content Editor",
  email: "editor@bostaurus.test",
  isActive: true,
  roles: ["CMS_EDITOR"],
  customPermissions: [],
  zones: [],
  permissions: ["CMS:HOME", "CMS:SECTION_CREATE", "CMS:SECTION_EDIT", "CMS:IMAGE_UPLOAD", "CMS:SEO"],
  globalZoneAccess: false,
  hasCustomGrant: true,
};

const superAdmin: AccessDto = {
  id: "super-1",
  name: "Super Admin",
  email: "super@bostaurus.test",
  isActive: true,
  roles: ["SUPER_ADMIN"],
  zones: [],
  permissions: ["CMS:VIEW", "CMS:MANAGE", "ROLE:MANAGE"],
  globalZoneAccess: true,
  hasCustomGrant: false,
};

const regularAdmin: AccessDto = {
  id: "admin-1",
  name: "Zone Admin",
  email: "admin@bostaurus.test",
  isActive: true,
  roles: ["ADMIN"],
  zones: [{ id: "z1", code: "Z1", name: "North", isActive: true }],
  permissions: ["DASHBOARD:VIEW", "BOOKING:VIEW"],
  globalZoneAccess: false,
  hasCustomGrant: false,
};

describe("RBAC & granular CMS page/action permissions", () => {
  it("allows SUPER_ADMIN unrestricted global CMS access", () => {
    expect(canAccessCmsPage(superAdmin, "home")).toBe(true);
    expect(canAccessCmsPage(superAdmin, "contact")).toBe(true);
    expect(() => authorizeCms(superAdmin, "contact", "CMS:PUBLISH")).not.toThrow();
    expect(canSeeAdminPage(superAdmin, "/admin/cms/builder")).toBe(true);
  });

  it("enforces page-level and action-level restrictions on CMS editors", () => {
    expect(canAccessCmsPage(cmsHomeEditor, "home")).toBe(true);
    expect(canAccessCmsPage(cmsHomeEditor, "about")).toBe(false);
    expect(canAccessCmsPage(cmsHomeEditor, "services")).toBe(false);
    expect(canSeeAdminPage(cmsHomeEditor, "/admin/cms/builder")).toBe(true);

    expect(() => authorizeCms(cmsHomeEditor, "home", "CMS:SECTION_CREATE")).not.toThrow();
    expect(() => authorizeCms(cmsHomeEditor, "home", "CMS:SEO")).not.toThrow();
    expect(() => authorizeCms(cmsHomeEditor, "about", "CMS:SECTION_CREATE")).toThrow();
    expect(() => authorizeCms(cmsHomeEditor, "home", "CMS:PUBLISH")).toThrow();
    expect(() => authorizeCms(cmsHomeEditor, "home", "CMS:SECTION_DELETE")).toThrow();
  });

  it("keeps standard ADMIN restricted from CMS & role management without custom grant", () => {
    expect(canAccessCmsPage(regularAdmin, "home")).toBe(false);
    expect(canSeeAdminPage(regularAdmin, "/admin/cms/builder")).toBe(false);
    expect(() => authorize(regularAdmin, "ROLE:MANAGE")).toThrow();
    expect(() => authorizeCms(regularAdmin, "home", "CMS:SECTION_CREATE")).toThrow();
  });
});

describe("CMS section validation, mandatory image checks & XSS protection", () => {
  it("rejects mandatory-image sections without an image or alt text", () => {
    const parsed = cmsPageSectionInputSchema.parse({
      sectionType: "BANNER_CTA",
      title: "Monsoon Feed Screening",
      subtitle: "Special Farm Offer",
      ctaLabel: "Book Now",
      ctaHref: "/services",
    });

    expect(() => validateSectionContentRequirements(parsed)).toThrow();
  });

  it("accepts valid banner section with image, alt text, and safe CTA", () => {
    const parsed = cmsPageSectionInputSchema.parse({
      sectionType: "BANNER_CTA",
      title: "Monsoon Feed Screening",
      subtitle: "Fast Digital Reports",
      imageUrl: "/images/figma/home-hero.png",
      imageAlt: "Agronomist testing feed samples in lab",
      ctaLabel: "Explore Services",
      ctaHref: "/services",
    });

    expect(() => validateSectionContentRequirements(parsed)).not.toThrow();
  });

  it("blocks script/event-handler markup and javascript URLs in CMS and SEO fields", () => {
    expect(() =>
      cmsPageSectionInputSchema.parse({
        sectionType: "CUSTOM_CONTENT",
        title: "<script>alert(1)</script>",
      }),
    ).toThrow();

    expect(() =>
      cmsPageSectionInputSchema.parse({
        sectionType: "CUSTOM_CONTENT",
        title: "Safe Title",
        ctaLabel: "Click",
        ctaHref: "javascript:alert(1)",
      }),
    ).toThrow();

    expect(() =>
      cmsPageSeoSchema.parse({
        metaTitle: "Services | Bostaurus Lab",
        metaDescription: "Explore Bostaurus testing services <script>bad()</script>",
      }),
    ).toThrow();
  });

  it("allows partial page-level settings patches and rejects empty/unsafe patches", () => {
    const parsed = cmsSiteSettingsPatchSchema.parse({
      servicesBannerTitle: "Our Testing Services",
      servicesBannerSubtitle: "Precision agri analytics",
      servicesBannerImageUrl: "/images/figma/services-banner.png",
    });
    expect(parsed.servicesBannerTitle).toBe("Our Testing Services");

    expect(() => cmsSiteSettingsPatchSchema.parse({})).toThrow();
    expect(() =>
      cmsSiteSettingsPatchSchema.parse({
        heroCtaHref: "javascript:alert(1)",
      }),
    ).toThrow();
  });
});
