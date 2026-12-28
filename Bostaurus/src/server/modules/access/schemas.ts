import { z } from "zod";
import { permissions, staffRoles } from "@/contracts/access";
import { validPassword } from "@/server/auth/password";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(256),
});

export const profileSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
});

const roleCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9_]{1,40}$/);

const permissionArraySchema = z.array(z.enum(permissions)).max(100);

export const createStaffSchema = profileSchema.extend({
  password: z.string().refine(validPassword),
  role: roleCodeSchema.default("LAB_ASSISTANT"),
  customPermissions: permissionArraySchema.optional(),
});

export const roleSchema = z.strictObject({
  role: roleCodeSchema,
});

export const createCustomRoleSchema = z.strictObject({
  code: roleCodeSchema.refine(
    (code) => !staffRoles.some((sys) => sys === code),
    "System role codes cannot be recreated.",
  ),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).nullable().optional(),
  permissions: permissionArraySchema.min(1),
});

export const updateRolePermissionsSchema = z.strictObject({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  isActive: z.boolean().optional(),
  permissions: permissionArraySchema,
});

export const userPermissionsSchema = z.strictObject({
  permissions: permissionArraySchema,
});

export const adminResetPasswordSchema = z.strictObject({
  password: z.string().refine(validPassword),
});

export const activeSchema = z.strictObject({ isActive: z.boolean() });
export const assignmentSchema = z.strictObject({
  zoneId: z.string().min(1).max(100),
  assigned: z.boolean(),
});
export const zoneAssignmentsSchema = z.strictObject({
  zoneIds: z.array(z.string().min(1).max(100)).max(100),
});
export const zoneSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,24}$/),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
});
export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});
