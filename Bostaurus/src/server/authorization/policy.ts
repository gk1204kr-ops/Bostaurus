import "server-only";
import type { AccessDto } from "@/contracts/access";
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
  if (permission === "LAB_RESULT:REVIEW" && !actor.roles.includes("SUPER_ADMIN"))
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
  if (
    ["REPORT:VERIFY", "REPORT:PUBLISH"].includes(permission) &&
    !actor.roles.includes("SUPER_ADMIN")
  )
    throw new AppError("FORBIDDEN");
  // Catalogue writes and all Phase 2 management actions stay Super Admin-only.
  if (!staffReadPermissions.includes(permission) && !actor.roles.includes("SUPER_ADMIN"))
    throw new AppError("FORBIDDEN");
  if (zoneId && !actor.zones.some((zone) => zone.id === zoneId && zone.isActive))
    throw new AppError("FORBIDDEN");
}
export function hasZoneAccess(actor: AccessDto, zoneId: string) {
  return actor.isActive && actor.zones.some((zone) => zone.id === zoneId && zone.isActive);
}
export function getAccessibleZoneIds(actor: AccessDto) {
  return actor.isActive ? actor.zones.filter((zone) => zone.isActive).map((zone) => zone.id) : [];
}
