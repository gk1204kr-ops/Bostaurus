import "server-only";
import type { AccessDto, PermissionCode } from "@/contracts/access";
import { permissions } from "@/contracts/access";
import { AppError } from "@/server/api/errors";

export function authorize(actor: AccessDto | null, permission: string, zoneId?: string) {
  if (!actor) throw new AppError("AUTHENTICATION_REQUIRED");
  if (
    !actor.isActive ||
    !permissions.some((value) => value === permission) ||
    !actor.permissions.includes(permission)
  )
    throw new AppError("FORBIDDEN");

  const isSuperAdmin = actor.roles.includes("SUPER_ADMIN");
  if (!isSuperAdmin && !actor.hasCustomGrant) {
    const staffReadPermissions = [
      "DASHBOARD:VIEW",
      "CATALOGUE:VIEW",
      "PRICING:VIEW",
      "PACKAGE:VIEW",
      "SERVICEABILITY:VIEW",
      "BOOKING:VIEW",
      "PAYMENT:VIEW",
      "LOGISTICS:VIEW",
      "LOGISTICS:MANAGE",
      "SAMPLE:INTAKE",
      "LAB_TEST:VIEW",
      "LAB_TEST:START",
      "LAB_RESULT:EDIT",
      "LAB_RESULT:SUBMIT",
      "REPORT:VIEW",
      "REPORT:GENERATE",
      "ANALYTICS:VIEW",
    ];
    if (
      permission === "ANALYTICS:VIEW" &&
      !actor.roles.some((role) => ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"].includes(role))
    )
      throw new AppError("FORBIDDEN");
    if (
      ["BOOKING:VIEW", "PAYMENT:VIEW", "LOGISTICS:VIEW", "LOGISTICS:MANAGE"].includes(permission) &&
      !actor.roles.some((role) => role === "SUPER_ADMIN" || role === "ADMIN")
    )
      throw new AppError("FORBIDDEN");
    if (
      permission === "SAMPLE:INTAKE" &&
      !actor.roles.some((role) => ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"].includes(role))
    )
      throw new AppError("FORBIDDEN");
    if (
      ["LAB_TEST:VIEW"].includes(permission) &&
      !actor.roles.some((role) => ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"].includes(role))
    )
      throw new AppError("FORBIDDEN");
    if (
      ["LAB_TEST:START", "LAB_RESULT:EDIT", "LAB_RESULT:SUBMIT"].includes(permission) &&
      !actor.roles.some((role) => role === "SUPER_ADMIN" || role === "LAB_ASSISTANT")
    )
      throw new AppError("FORBIDDEN");
    if (permission === "LAB_RESULT:REVIEW" && !isSuperAdmin)
      throw new AppError("FORBIDDEN");
    if (
      permission === "REPORT:VIEW" &&
      !actor.roles.some((role) => ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"].includes(role))
    )
      throw new AppError("FORBIDDEN");
    if (
      permission === "REPORT:GENERATE" &&
      !actor.roles.some((role) => role === "SUPER_ADMIN" || role === "LAB_ASSISTANT")
    )
      throw new AppError("FORBIDDEN");
    if (["REPORT:VERIFY", "REPORT:PUBLISH"].includes(permission) && !isSuperAdmin)
      throw new AppError("FORBIDDEN");
    // Built-in ADMIN/LAB_ASSISTANT without explicit custom role/permission grants stay strictly scoped.
    if (!staffReadPermissions.includes(permission))
      throw new AppError("FORBIDDEN");
  }

  if (zoneId && !actor.zones.some((zone) => zone.id === zoneId && zone.isActive))
    throw new AppError("FORBIDDEN");
}

const CMS_PAGE_PERMISSION: Record<string, PermissionCode> = {
  home: "CMS:HOME",
  about: "CMS:ABOUT",
  services: "CMS:SERVICES",
  contact: "CMS:CONTACT",
  sectors: "CMS:PAGES",
  certifications: "CMS:PAGES",
  blog: "CMS:PAGES",
  news: "CMS:PAGES",
  resources: "CMS:PAGES",
  faq: "CMS:PAGES",
  privacy: "CMS:PAGES",
  terms: "CMS:PAGES",
};

export function canAccessCmsPage(actor: AccessDto | null, pageKey: string): boolean {
  if (!actor || !actor.isActive) return false;
  if (actor.roles.includes("SUPER_ADMIN") || actor.permissions.includes("CMS:MANAGE")) return true;
  const pagePerm = CMS_PAGE_PERMISSION[pageKey] ?? "CMS:PAGES";
  return actor.permissions.includes(pagePerm);
}

export function authorizeCms(
  actor: AccessDto | null,
  pageKey: string | null,
  actionPermission: PermissionCode,
) {
  if (!actor) throw new AppError("AUTHENTICATION_REQUIRED");
  if (!actor.isActive) throw new AppError("FORBIDDEN");
  if (actor.roles.includes("SUPER_ADMIN")) return;
  const hasAction =
    actor.permissions.includes("CMS:MANAGE") || actor.permissions.includes(actionPermission);
  if (!hasAction) throw new AppError("FORBIDDEN");
  if (pageKey && !canAccessCmsPage(actor, pageKey)) {
    throw new AppError("FORBIDDEN");
  }
}

export function hasZoneAccess(actor: AccessDto, zoneId: string) {
  return actor.isActive && actor.zones.some((zone) => zone.id === zoneId && zone.isActive);
}

export function getAccessibleZoneIds(actor: AccessDto) {
  return actor.isActive ? actor.zones.filter((zone) => zone.isActive).map((zone) => zone.id) : [];
}
