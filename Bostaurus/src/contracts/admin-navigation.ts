import type { AccessDto } from "./access";

const laboratoryPages = new Set([
  "/admin",
  "/admin/samples",
  "/admin/lab-intake",
  "/admin/laboratory",
  "/admin/reports",
]);

// Menu visibility supplements, and never replaces, server permission checks.
export function canSeeAdminPage(actor: AccessDto, href: string) {
  if (actor.roles.some((role) => role === "SUPER_ADMIN" || role === "ADMIN")) return true;
  return actor.roles.includes("LAB_ASSISTANT") && laboratoryPages.has(href);
}
