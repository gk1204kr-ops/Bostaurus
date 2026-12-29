import { z } from "zod";
import { validPassword } from "@/server/auth/password";

const phone = z.string().trim().min(7).max(32);
export const loginIdSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(4)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9._-]*$/);
export const mobileCredentialLoginSchema = z
  .object({
    identifier: z.string().trim().min(3).max(254),
    password: z.string().min(1).max(256),
    accountType: z.enum(["CUSTOMER", "STAFF"]).optional(),
  })
  .strict();
export const customerRegistrationSchema = z
  .object({
    password: z.string().refine(validPassword),
    fullName: z.string().trim().min(1).max(160),
    email: z.string().trim().toLowerCase().email().max(254),
    verificationMethod: z.enum(["EMAIL_LINK", "EMAIL_OTP"]).default("EMAIL_LINK"),
  })
  .strict();
export const customerEmailSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    verificationMethod: z.enum(["EMAIL_LINK", "EMAIL_OTP"]).default("EMAIL_LINK"),
  })
  .strict();
export const customerAccountTokenSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  })
  .strict();
export const customerEmailOtpSchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(254),
  otp: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/),
});
export const customerEmailVerificationSchema = z.union([
  customerAccountTokenSchema,
  customerEmailOtpSchema,
]);
export const customerPasswordResetSchema = customerAccountTokenSchema
  .extend({
    password: z.string().refine(validPassword),
  })
  .strict();
export const customerPasswordRecoverySchema = z.union([
  customerPasswordResetSchema,
  customerEmailOtpSchema.extend({ password: z.string().refine(validPassword) }).strict(),
]);
export const otpRequestSchema = z.object({ phone }).strict();
export const otpVerifySchema = z
  .object({
    phone,
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/),
  })
  .strict();
export const refreshSchema = z
  .object({ refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })
  .strict();
export const profileSchema = z
  .object({
    fullName: z.string().trim().min(1).max(160),
    email: z.string().trim().toLowerCase().email().max(254).nullable().optional(),
    phone: phone.nullable().optional(),
    alternatePhone: phone.nullable().optional(),
    companyName: z.string().trim().max(160).nullable().optional(),
    customerType: z
      .enum(["INDIVIDUAL", "FARM", "DAIRY", "FEED_MILL", "AGRIBUSINESS", "COOPERATIVE", "INSTITUTION"])
      .nullable()
      .optional(),
  })
  .strict();
export const customerPasswordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().refine(validPassword, {
      message: "Password must be at least 12 characters and at most 72 UTF-8 bytes.",
    }),
  })
  .strict();
export const addressSchema = z
  .object({
    label: z.string().trim().max(80).nullable().optional(),
    addressType: z
      .enum(["HOME", "OFFICE", "FARM", "LAB_PICKUP", "OTHER"])
      .nullable()
      .optional(),
    recipientName: z.string().trim().min(1).max(160),
    phone: phone.nullable().optional(),
    addressLine1: z.string().trim().min(1).max(240),
    addressLine2: z.string().trim().max(240).nullable().optional(),
    city: z.string().trim().min(1).max(100),
    district: z.string().trim().max(100).nullable().optional(),
    state: z.string().trim().min(1).max(100),
    postalCode: z
      .string()
      .trim()
      .regex(/^\d{6}$/),
    country: z.string().trim().length(2).default("IN"),
    landmark: z.string().trim().max(160).nullable().optional(),
    pickupInstructions: z.string().trim().max(300).nullable().optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();
export const addressUpdateSchema = addressSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);
export const serviceAreaSchema = z
  .object({
    zoneId: z.string().min(1).max(64),
    postalCode: z
      .string()
      .trim()
      .regex(/^\d{6}$/),
    isActive: z.boolean().optional(),
    customerArrangedCourierAvailable: z.boolean(),
    bostaurusPickupAvailable: z.boolean(),
  })
  .strict();

export function normalizePhone(value: string) {
  const compact = value.trim().replace(/[\s().-]/g, "");
  const normalized = compact.startsWith("+")
    ? compact
    : compact.length === 10
      ? "+91" + compact
      : /^0\d{10}$/.test(compact)
        ? "+91" + compact.slice(1)
        : /^91\d{10}$/.test(compact)
          ? "+" + compact
          : compact;
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) throw new Error("INVALID_PHONE");
  return normalized;
}
