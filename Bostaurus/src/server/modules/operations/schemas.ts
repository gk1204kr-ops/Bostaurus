import { z } from "zod";
import { bookingStatusSchema } from "@/server/modules/booking/schemas";
import { sampleStatusSchema, shipmentStatusSchema } from "@/server/modules/logistics/schemas";

const optionalText = z
  .string()
  .trim()
  .max(100)
  .transform((value) => value || undefined)
  .optional();
const optionalId = z.string().trim().min(1).max(100).optional();
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

export const operationsPageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

export const bookingOperationsQuerySchema = operationsPageSchema.extend({
  search: optionalText,
  dateFrom: dateOnly,
  dateTo: dateOnly,
  status: bookingStatusSchema.optional(),
  paymentStatus: z.enum(["CREATED", "PENDING", "PAID", "FAILED"]).optional(),
  zoneId: optionalId,
  logisticsMode: z.enum(["CUSTOMER_COURIER", "BOSTAURUS_PICKUP"]).optional(),
  shipmentStatus: shipmentStatusSchema.optional(),
  sampleStatus: sampleStatusSchema.optional(),
});

export const customerOperationsQuerySchema = operationsPageSchema.extend({
  search: optionalText,
  zoneId: optionalId,
});

export const shipmentOperationsQuerySchema = operationsPageSchema.extend({
  search: optionalText,
  zoneId: optionalId,
  flow: z.enum(["CUSTOMER_COURIER", "BOSTAURUS_PICKUP"]).optional(),
  status: shipmentStatusSchema.optional(),
  queue: z
    .enum(["AWAITING_DISPATCH", "IN_TRANSIT", "DELIVERED", "EXCEPTION", "PICKUP_OVERDUE"])
    .optional(),
});

export const sampleOperationsQuerySchema = operationsPageSchema.extend({
  search: optionalText,
  zoneId: optionalId,
  status: sampleStatusSchema.optional(),
  queue: z.enum(["EXPECTED", "AWAITING_VERIFICATION", "RECENT_DECISIONS"]).optional(),
});

export type BookingOperationsQuery = z.infer<typeof bookingOperationsQuerySchema>;
export type CustomerOperationsQuery = z.infer<typeof customerOperationsQuerySchema>;
export type ShipmentOperationsQuery = z.infer<typeof shipmentOperationsQuerySchema>;
export type SampleOperationsQuery = z.infer<typeof sampleOperationsQuerySchema>;
