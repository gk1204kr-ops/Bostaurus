import { z } from "zod";

const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{2,40}$/, "Use 2–40 letters, numbers, underscores, or hyphens.");
const optionalText = z.string().trim().max(2000).nullable().optional();
const decimal = z
  .string()
  .trim()
  .regex(/^-?\d{1,10}(\.\d{1,4})?$/);
const money = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/)
  .refine((value) => Number(value) > 0, "Amount must be greater than zero.");

export const catalogueCategorySchema = z.strictObject({
  code,
  name: z.string().trim().min(1).max(120),
  description: optionalText,
  displayOrder: z.number().int().min(0).max(100000).default(0),
});
export const sampleTypeSchema = z.strictObject({
  code,
  name: z.string().trim().min(1).max(120),
  description: optionalText,
  defaultUnit: z.string().trim().max(40).nullable().optional(),
});
export const parameterSchema = z.strictObject({
  code,
  name: z.string().trim().min(1).max(120),
  description: optionalText,
  defaultUnit: z.string().trim().max(40).nullable().optional(),
  resultType: z.enum(["NUMERIC", "TEXT", "BOOLEAN", "QUALITATIVE"]),
});
export const catalogueTestSchema = z.strictObject({
  code,
  name: z.string().trim().min(1, "Enter a test name.").max(160),
  categoryId: z.string().trim().min(1, "Select a category.").max(100),
  imageUrl: z.string().url().max(1000).nullable().optional(),
  imagePublicId: z.string().trim().max(300).nullable().optional(),
});
export const testVersionSchema = z
  .strictObject({
    description: optionalText,
    sampleTypeId: z.string().trim().min(1, "Select a sample type.").max(100),
    sampleQuantity: z
      .string()
      .trim()
      .regex(/^\d{1,9}(\.\d{1,3})?$/, "Use up to 9 digits and 3 decimal places.")
      .refine((value) => Number(value) > 0, "Quantity must be greater than zero.")
      .nullable()
      .optional(),
    sampleQuantityUnit: z.string().trim().max(40).nullable().optional(),
    sampleInstructions: optionalText,
    customerInstructions: optionalText,
    turnaroundHours: z.number().int().min(1).max(8760).nullable().optional(),
    methodReference: z.string().trim().max(300).nullable().optional(),
  })
  .refine((value) => !value.sampleQuantity || !!value.sampleQuantityUnit, {
    path: ["sampleQuantityUnit"],
    message: "Enter the unit for the sample quantity.",
  });
export const testParameterSchema = z
  .strictObject({
    parameterDefinitionId: z.string().trim().min(1, "Select a parameter.").max(100),
    displayOrder: z.number().int().min(0).max(100000).default(0),
    unit: z.string().trim().max(40).nullable().optional(),
    isRequired: z.boolean().default(true),
    decimalPrecision: z.number().int().min(0).max(6).nullable().optional(),
    referenceMin: decimal.nullable().optional(),
    referenceMax: decimal.nullable().optional(),
    referenceText: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (value) =>
      !(
        value.referenceMin &&
        value.referenceMax &&
        Number(value.referenceMin) > Number(value.referenceMax)
      ),
    { message: "Reference minimum cannot exceed maximum", path: ["referenceMin"] },
  );
export const packageSchema = z.strictObject({
  code,
  name: z.string().trim().min(1).max(160),
  description: optionalText,
  displayOrder: z.number().int().min(0).max(100000).default(0),
});
export const packageItemSchema = z.strictObject({
  testId: z.string().trim().min(1, "Select a test.").max(100),
  displayOrder: z.number().int().min(0).max(100000).default(0),
});
export const priceSchema = z
  .strictObject({
    amount: money,
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/)
      .default("INR"),
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().nullable().optional(),
  })
  .refine((value) => !value.effectiveTo || value.effectiveTo > value.effectiveFrom, {
    message: "Effective end must be after start",
    path: ["effectiveTo"],
  });
export const priceUpdateSchema = z
  .strictObject({
    amount: money,
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/),
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().nullable(),
    isActive: z.boolean(),
  })
  .refine((value) => !value.effectiveTo || value.effectiveTo > value.effectiveFrom, {
    message: "Effective end must be after start",
    path: ["effectiveTo"],
  });
export const catalogueListSchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(40).optional(),
  sampleType: z.string().trim().max(40).optional(),
  active: z.enum(["true", "false"]).optional(),
});
