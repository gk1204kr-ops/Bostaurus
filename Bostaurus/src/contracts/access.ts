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
  "STAFF:PASSWORD_RESET",
  "ROLE:VIEW",
  "ROLE:MANAGE",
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
  "SETTINGS:VIEW",
  "SETTINGS:MANAGE",
  "CMS:VIEW",
  "CMS:MANAGE",
  "CMS:HOME",
  "CMS:ABOUT",
  "CMS:SERVICES",
  "CMS:CONTACT",
  "CMS:PAGES",
  "CMS:SECTION_CREATE",
  "CMS:SECTION_EDIT",
  "CMS:SECTION_DELETE",
  "CMS:IMAGE_UPLOAD",
  "CMS:PUBLISH",
  "CMS:SEO",
] as const;

export type PermissionCode = (typeof permissions)[number];

export const PERMISSION_GROUPS: Array<{
  group: string;
  items: PermissionCode[];
}> = [
  {
    group: "Overview & Analytics",
    items: ["DASHBOARD:VIEW", "ANALYTICS:VIEW", "AUDIT:VIEW", "SETTINGS:VIEW", "SETTINGS:MANAGE"],
  },
  {
    group: "Operations & Logistics",
    items: [
      "BOOKING:VIEW",
      "PAYMENT:VIEW",
      "LOGISTICS:VIEW",
      "LOGISTICS:MANAGE",
      "SAMPLE:INTAKE",
    ],
  },
  {
    group: "Laboratory & Reports",
    items: [
      "LAB_TEST:VIEW",
      "LAB_TEST:START",
      "LAB_RESULT:EDIT",
      "LAB_RESULT:SUBMIT",
      "LAB_RESULT:REVIEW",
      "REPORT:VIEW",
      "REPORT:GENERATE",
      "REPORT:VERIFY",
      "REPORT:PUBLISH",
    ],
  },
  {
    group: "Catalogue, Pricing & Service Areas",
    items: [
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
    ],
  },
  {
    group: "Users, Roles & Zones",
    items: [
      "STAFF:VIEW",
      "STAFF:CREATE",
      "STAFF:UPDATE",
      "STAFF:ACTIVATE",
      "STAFF:DEACTIVATE",
      "STAFF:ASSIGN_ROLE",
      "STAFF:ASSIGN_ZONE",
      "STAFF:PASSWORD_RESET",
      "ROLE:VIEW",
      "ROLE:MANAGE",
      "PERMISSION:VIEW",
      "ZONE:VIEW",
      "ZONE:CREATE",
      "ZONE:UPDATE",
      "ZONE:DEACTIVATE",
    ],
  },
  {
    group: "Website CMS — Pages & Actions",
    items: [
      "CMS:VIEW",
      "CMS:MANAGE",
      "CMS:HOME",
      "CMS:ABOUT",
      "CMS:SERVICES",
      "CMS:CONTACT",
      "CMS:PAGES",
      "CMS:SECTION_CREATE",
      "CMS:SECTION_EDIT",
      "CMS:SECTION_DELETE",
      "CMS:IMAGE_UPLOAD",
      "CMS:PUBLISH",
      "CMS:SEO",
    ],
  },
];

export interface StaffDto {
  id: string;
  email: string | null;
  name: string;
  isActive: boolean;
  roles: string[];
  customPermissions?: string[];
  zones: { id: string; code: string; name: string; isActive: boolean }[];
}

export interface AccessDto extends StaffDto {
  permissions: string[];
  globalZoneAccess: boolean;
  hasCustomGrant?: boolean;
}
