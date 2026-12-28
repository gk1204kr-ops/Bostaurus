export const staffRoles = ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"] as const;
export type StaffRole = (typeof staffRoles)[number];
export const permissions = [
  "DASHBOARD:VIEW",
  "STAFF:VIEW",
  "STAFF:CREATE",
  "STAFF:UPDATE",
  "STAFF:ACTIVATE",
  "STAFF:DEACTIVATE",
  "STAFF:ASSIGN_ROLE",
  "STAFF:ASSIGN_ZONE",
  "ROLE:VIEW",
  "PERMISSION:VIEW",
  "ZONE:VIEW",
  "ZONE:CREATE",
  "ZONE:UPDATE",
  "ZONE:DEACTIVATE",
  "AUDIT:VIEW",
  "CATALOGUE:VIEW",
  "CATALOGUE:CREATE",
  "CATALOGUE:UPDATE",
  "CATALOGUE:PUBLISH",
  "PRICING:VIEW",
  "PRICING:MANAGE",
  "PACKAGE:VIEW",
  "PACKAGE:MANAGE",
  "SERVICEABILITY:VIEW",
  "SERVICEABILITY:MANAGE",
  "BOOKING:VIEW",
  "PAYMENT:VIEW",
  "LOGISTICS:VIEW",
  "LOGISTICS:MANAGE",
  "SAMPLE:INTAKE",
  "LAB_TEST:VIEW",
  "LAB_TEST:START",
  "LAB_RESULT:EDIT",
  "LAB_RESULT:SUBMIT",
  "LAB_RESULT:REVIEW",
  "REPORT:VIEW",
  "REPORT:GENERATE",
  "REPORT:VERIFY",
  "REPORT:PUBLISH",
  "ANALYTICS:VIEW",
  "CMS:VIEW",
  "CMS:MANAGE",
] as const;
export type PermissionCode = (typeof permissions)[number];
export interface StaffDto {
  id: string;
  email: string | null;
  name: string;
  isActive: boolean;
  roles: string[];
  zones: { id: string; code: string; name: string; isActive: boolean }[];
}
export interface AccessDto extends StaffDto {
  permissions: string[];
  globalZoneAccess: boolean;
}
