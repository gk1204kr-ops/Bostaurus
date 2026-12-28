import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .max(100)
  .transform((value) => value || undefined)
  .optional();

export const labTestStatusSchema = z.enum([
  "QUEUED",
  "IN_PROGRESS",
  "RESULTS_ENTERED",
  "SUBMITTED_FOR_REVIEW",
  "COMPLETED",
  "CANCELLED",
]);

const optionalStatus = z.preprocess(
  (value) => (value === "" ? undefined : value),
  labTestStatusSchema.optional(),
);
const optionalDate = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
);

export const labTestQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(30),
    search: optionalText,
    zoneId: optionalText,
    status: optionalStatus,
    dateFrom: optionalDate,
    dateTo: optionalDate,
  })
  .refine((v) => !v.dateFrom || !v.dateTo || v.dateTo >= v.dateFrom, {
    message: "End date must be on or after start date.",
    path: ["dateTo"],
  });

const resultValueSchema = z
  .object({
    parameterId: z.string().trim().min(1).max(100),
    numericValue: z
      .string()
      .trim()
      .regex(/^-?(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,6})?$/)
      .optional(),
    numericQualifier: z.enum(["LESS_THAN", "GREATER_THAN"]).nullable().optional(),
    textValue: z.string().trim().min(1).max(2000).optional(),
    booleanValue: z.boolean().optional(),
    qualitativeValue: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .refine(
    (value) =>
      [value.numericValue, value.textValue, value.booleanValue, value.qualitativeValue].filter(
        (entry) => entry !== undefined,
      ).length === 1,
    { message: "Exactly one typed result value is required" },
  );

export const saveLabResultsSchema = z
  .object({ parameters: z.array(resultValueSchema).max(100) })
  .strict()
  .refine(
    (value) =>
      new Set(value.parameters.map((parameter) => parameter.parameterId)).size ===
      value.parameters.length,
    { message: "Duplicate parameter entry" },
  );

export const labSampleMetadataSchema = z.object({
  schemaVersion: z.literal(1),
  shipment: z
    .object({
      flow: z.string(),
      status: z.string(),
      courierProvider: z.string().nullable(),
      trackingNumber: z.string().nullable(),
      pickupReference: z.string().nullable(),
      dispatchedAt: z.string().datetime().nullable(),
      deliveredAt: z.string().datetime().nullable(),
    })
    .nullable(),
  testSpecific: z.object({
    sampleInstructions: z.string().nullable(),
    customerInstructions: z.string().nullable(),
    methodReference: z.string().nullable(),
  }),
});

export type LabTestQuery = z.infer<typeof labTestQuerySchema>;
export type SaveLabResultsInput = z.infer<typeof saveLabResultsSchema>;
