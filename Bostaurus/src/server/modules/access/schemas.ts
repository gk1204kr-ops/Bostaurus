import { z } from "zod";
import { staffRoles } from "@/contracts/access";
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
export const createStaffSchema = profileSchema.extend({
  password: z.string().refine(validPassword),
  role: z.enum(staffRoles),
});
export const roleSchema = z.strictObject({ role: z.enum(staffRoles) });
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
