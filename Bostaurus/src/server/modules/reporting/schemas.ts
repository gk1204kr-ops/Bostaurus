import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .max(100)
  .transform((value) => value || undefined)
  .optional();

export const reportVersionStatusSchema = z.enum([
  "AWAITING_VERIFICATION",
  "VERIFIED",
  "PUBLISHED",
  "SUPERSEDED",
]);

export const staffReportQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
  search: optionalText,
  zoneId: optionalText,
  status: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.enum(["DRAFT", "AWAITING_VERIFICATION", "VERIFIED", "PUBLISHED"]).optional(),
  ),
  queue: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.enum(["READY_TO_GENERATE", "AWAITING_VERIFICATION", "VERIFIED", "PUBLISHED"]).optional(),
  ),
});

export const customerReportQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const generateReportSchema = z
  .object({ sampleId: z.string().trim().min(1).max(100) })
  .strict();
export const amendReportSchema = z.object({ reason: z.string().trim().min(5).max(500) }).strict();

const resultSchema = z.object({
  parameterCode: z.string(),
  parameterName: z.string(),
  resultType: z.enum(["NUMERIC", "TEXT", "BOOLEAN", "QUALITATIVE"]),
  displayValue: z.string(),
  numericValue: z.string().nullable(),
  numericQualifier: z.enum(["LESS_THAN", "GREATER_THAN"]).nullable(),
  textValue: z.string().nullable(),
  booleanValue: z.boolean().nullable(),
  qualitativeValue: z.string().nullable(),
  unit: z.string().nullable(),
  referenceMin: z.string().nullable(),
  referenceMax: z.string().nullable(),
  referenceText: z.string().nullable(),
  displayOrder: z.number().int(),
});

export const reportSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  reportNumber: z.string(),
  versionNumber: z.number().int().positive(),
  generatedAt: z.string().datetime(),
  isDemoSample: z.boolean().optional(),
  laboratory: z.object({
    name: z.literal("Bostaurus Lab"),
    description: z.string(),
    address: z.string().nullable(),
    contact: z.string().nullable(),
  }),
  customer: z.object({
    fullName: z.string(),
    email: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    companyName: z.string().nullable().optional(),
    address: z.string().nullable().optional(),
  }),
  booking: z.object({
    bookingNumber: z.string(),
    createdAt: z.string().optional(),
  }),
  sample: z.object({
    sampleIdentifier: z.string(),
    accessionNumber: z.string(),
    barcode: z.string(),
    sampleTypeCode: z.string(),
    sampleTypeName: z.string(),
    specimenContainer: z.string().nullable(),
    receivedQuantity: z.string().nullable(),
    quantityUnit: z.string().nullable(),
    condition: z.string(),
    collectedAt: z.string().datetime().nullable(),
    receivedAt: z.string().datetime(),
    acceptedAt: z.string().datetime(),
  }),
  tests: z
    .array(
      z.object({
        labTestId: z.string(),
        testCode: z.string(),
        testName: z.string(),
        testVersion: z.number().int().positive(),
        completedAt: z.string().datetime(),
        methodReference: z.string().nullable().optional(),
        notes: z.string().nullable().optional(),
        results: z.array(resultSchema),
      }),
    )
    .min(1),
});

export type StaffReportQuery = z.infer<typeof staffReportQuerySchema>;
export type CustomerReportQuery = z.infer<typeof customerReportQuerySchema>;
export type ReportSnapshot = z.infer<typeof reportSnapshotSchema>;
