import { z } from "zod";

const dateTime = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));
const remarks = z.string().trim().min(1).max(500).optional();
const courierProvider = z.string().trim().min(2).max(80);
const trackingNumber = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._\/-]{4,79}$/);

export const ownCourierSchema = z
  .object({
    courierProvider,
    trackingNumber,
    dispatchedAt: dateTime,
    remarks,
  })
  .strict();

export const pickupRequestSchema = z.object({ remarks }).strict();

export const shipmentStatusSchema = z.enum([
  "PICKUP_REQUESTED",
  "PICKUP_SCHEDULED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "RECEIVED",
  "CANCELLED",
  "EXCEPTION",
]);

export const shipmentUpdateSchema = z
  .object({
    status: shipmentStatusSchema,
    courierProvider: courierProvider.optional(),
    trackingNumber: trackingNumber.optional(),
    pickupReference: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9._\/-]{3,79}$/)
      .optional(),
    scheduledPickupAt: dateTime.optional(),
    pickedUpAt: dateTime.optional(),
    dispatchedAt: dateTime.optional(),
    deliveredAt: dateTime.optional(),
    remarks,
  })
  .strict();

export const sampleStatusSchema = z.enum(["EXPECTED", "RECEIVED", "ACCEPTED", "REJECTED"]);
export const sampleConditionSchema = z.enum([
  "ACCEPTABLE",
  "DAMAGED",
  "INSUFFICIENT",
  "CONTAMINATED",
  "OTHER",
]);

export const receiveSampleSchema = z
  .object({
    receivedAt: dateTime.optional(),
    receivedQuantity: z
      .string()
      .regex(/^[0-9]{1,9}(?:\.[0-9]{1,3})?$/)
      .refine((v) => Number(v) > 0, "Received quantity must be greater than zero."),
    condition: sampleConditionSchema,
    specimenContainer: z.string().trim().min(1).max(120).optional(),
    notes: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const acceptSampleSchema = z
  .object({
    accessionNumber: z
      .string()
      .trim()
      .regex(/^[A-Z0-9][A-Z0-9-]{5,39}$/)
      .optional(),
    barcode: z
      .string()
      .trim()
      .regex(/^[A-Z0-9][A-Z0-9-]{5,39}$/)
      .optional(),
    notes: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const rejectSampleSchema = z
  .object({
    rejectionReason: z.string().trim().min(3).max(500),
    notes: z.string().trim().min(1).max(500).optional(),
  })
  .strict();
