import type { AccessDto } from "./access";

const laboratoryPages = new Set([
  "/admin",
  "/admin/samples",
  "/admin/lab-intake",
  "/admin/laboratory",
  "/admin/reports",
  "/admin/account",
]);

const cmsPageRoutes = [
  "/admin/cms/builder",
  "/admin/cms",
  "/admin/cms/content",
  "/admin/cms/editorial",
  "/admin/cms/pages",
  "/admin/cms/enquiries",
];

// Menu visibility supplements, and never replaces, server permission checks.
export function canSeeAdminPage(actor: AccessDto, href: string) {
  if (actor.roles.some((role) => role === "SUPER_ADMIN")) return true;
  if (href === "/admin/account") return true;
  if (cmsPageRoutes.includes(href)) {
    return (actor.permissions ?? []).some((p) => p.startsWith("CMS:"));
  }
  if (actor.roles.includes("ADMIN") || actor.hasCustomGrant) {
    return true;
  }
  return actor.roles.includes("LAB_ASSISTANT") && laboratoryPages.has(href);
}
