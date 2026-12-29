import { z } from "zod";

const identifier = z.string().trim().min(1).max(80);

export const bookingCreateSchema = z
  .object({
    addressId: identifier,
    testIds: z.array(identifier).max(30).default([]),
    packageIds: z.array(identifier).max(15).default([]),
  })
  .strict()
  .refine((value) => value.testIds.length + value.packageIds.length > 0)
  .refine((value) => new Set(value.testIds).size === value.testIds.length)
  .refine((value) => new Set(value.packageIds).size === value.packageIds.length);

export const idempotencyKeySchema = z.string().regex(/^[A-Za-z0-9_-]{16,128}$/);

export const bookingStatusSchema = z.enum([
  "DRAFT",
  "AWAITING_PAYMENT",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
]);

export const bookingAddressSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  label: z.string().nullable().default(null),
  addressType: z.string().nullable().default(null),
  recipientName: z.string(),
  phone: z.string().nullable().default(null),
  addressLine1: z.string(),
  addressLine2: z.string().nullable().default(null),
  city: z.string(),
  district: z.string().nullable().default(null),
  state: z.string(),
  postalCode: z.string(),
  country: z.string(),
  landmark: z.string().nullable().default(null),
  pickupInstructions: z.string().nullable().default(null),
});

export const bookingDefinitionSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  category: z.object({ code: z.string(), name: z.string() }),
  description: z.string().nullable(),
  sampleType: z.object({ code: z.string(), name: z.string() }),
  sampleQuantity: z.string().nullable(),
  sampleQuantityUnit: z.string().nullable(),
  sampleInstructions: z.string().nullable(),
  customerInstructions: z.string().nullable(),
  turnaroundHours: z.number().int().nullable(),
  methodReference: z.string().nullable(),
  parameters: z.array(
    z.object({
      parameterDefinitionId: z.string().optional(),
      code: z.string(),
      name: z.string(),
      resultType: z.string(),
      unit: z.string().nullable(),
      isRequired: z.boolean(),
      decimalPrecision: z.number().int().min(0).max(8).nullable(),
      referenceMin: z.string().nullable(),
      referenceMax: z.string().nullable(),
      referenceText: z.string().nullable(),
      displayOrder: z.number().int(),
    }),
  ),
});
