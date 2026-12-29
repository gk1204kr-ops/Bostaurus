import "server-only";
import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import {
  getOperationalBooking,
  listOperationalBookings,
} from "@/server/modules/operations/service";
import { resolveSelection } from "./pricing";
import {
  bookingAddressSnapshotSchema,
  bookingCreateSchema,
  bookingDefinitionSnapshotSchema,
  idempotencyKeySchema,
  type bookingStatusSchema,
} from "./schemas";
import type { z } from "zod";

const bookingInclude = {
  serviceZone: true,
  customer: { include: { customerProfile: true } },
  items: { orderBy: { displayOrder: "asc" as const } },
  payments: { orderBy: { createdAt: "desc" as const }, take: 5 },
  reports: {
    include: { sample: true, currentPublishedVersion: true },
    orderBy: [{ createdAt: "asc" as const }],
  },
} satisfies Prisma.BookingInclude;
type BookingRecord = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;
type Status = z.infer<typeof bookingStatusSchema>;

function dto(record: BookingRecord, includeCustomer = false) {
  const publishedReports = record.reports.filter(
    (report) =>
      report.currentPublishedVersion?.status === "PUBLISHED" &&
      report.currentPublishedVersion.publishedAt,
  );
  const payments = Array.isArray((record as { payments?: Array<{ status: string }> }).payments)
    ? (record as { payments: Array<{ status: string }> }).payments
    : [];
  const paymentStatus =
    ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(record.status) ||
    payments.some((p) => p.status === "PAID")
      ? "PAID"
      : payments.some((p) => p.status === "PENDING")
        ? "PENDING"
        : payments.some((p) => p.status === "FAILED")
          ? "FAILED"
          : record.status === "CANCELLED" || record.status === "EXPIRED"
            ? record.status
            : "AWAITING_PAYMENT";
  return {
    id: record.id,
    bookingNumber: record.bookingNumber,
    status: record.status,
    paymentStatus,
    cancellable: record.status === "AWAITING_PAYMENT",
    sourceAddressId: record.sourceAddressId,
    address: bookingAddressSnapshotSchema.parse(record.addressSnapshot),
    zone: {
      id: record.serviceZone.id,
      code: record.serviceZone.code,
      name: record.serviceZone.name,
    },
    subtotal: record.subtotal.toFixed(2),
    discountAmount: record.discountAmount.toFixed(2),
    total: record.total.toFixed(2),
    currency: record.currency,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    confirmedAt: record.confirmedAt,
    cancelledAt: record.cancelledAt,
    items: record.items.map((item) => ({
      id: item.id,
      testId: item.testId,
      testVersionId: item.testVersionId,
      testCode: item.testCodeSnapshot,
      testName: item.testNameSnapshot,
      sourcePackageId: item.sourcePackageId,
      sourcePackageCode: item.sourcePackageCodeSnapshot,
      sourcePackageName: item.sourcePackageNameSnapshot,
      sourcePackagePrice: item.sourcePackagePriceSnapshot?.toFixed(2) ?? null,
      definition: bookingDefinitionSnapshotSchema.parse(item.definitionSnapshot),
      unitPrice: item.unitPrice.toFixed(2),
      currency: item.currency,
      displayOrder: item.displayOrder,
    })),
    reportStatus: publishedReports.length
      ? "REPORT_AVAILABLE"
      : record.reports.length
        ? "REPORT_BEING_PREPARED"
        : "LABORATORY_TESTING",
    reports: publishedReports.flatMap((report) =>
      report.currentPublishedVersion?.publishedAt
        ? [
            {
              id: report.id,
              reportNumber: report.reportNumber,
              version: report.currentPublishedVersion.versionNumber,
              publishedAt: report.currentPublishedVersion.publishedAt,
              sampleAccession: report.sample.accessionNumber,
            },
          ]
        : [],
    ),
    ...(includeCustomer
      ? {
          customer: {
            id: record.customer.id,
            phone: record.customer.phone,
            fullName: record.customer.customerProfile?.fullName ?? record.customer.name,
          },
        }
      : {}),
  };
}

function fingerprint(input: z.infer<typeof bookingCreateSchema>) {
  const canonical = {
    addressId: input.addressId,
    testIds: [...input.testIds].sort(),
    packageIds: [...input.packageIds].sort(),
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

function sameRequest(record: BookingRecord, hash: string) {
  if (record.requestFingerprint !== hash) throw new AppError("IDEMPOTENCY_CONFLICT");
  return dto(record);
}

export async function createBooking(
  db: PrismaClient,
  customerId: string,
  raw: unknown,
  rawKey: string | null,
  requestId: string,
) {
  const input = parseInput(bookingCreateSchema, raw);
  const key = parseInput(idempotencyKeySchema, rawKey);
  const hash = fingerprint(input);
  const unique = {
    customerUserId_idempotencyKey: { customerUserId: customerId, idempotencyKey: key },
  };
  const prior = await db.booking.findUnique({ where: unique, include: bookingInclude });
  if (prior) return sameRequest(prior, hash);
  try {
    return await db.$transaction(
      async (tx) => {
        // Catalogue writers use the same lock, so snapshots see one coherent set.
        await tx.$lock("catalogue-snapshot:284103");
        const repeat = await tx.booking.findUnique({ where: unique, include: bookingInclude });
        if (repeat) return sameRequest(repeat, hash);
        const address = await tx.address.findFirst({
          where: { id: input.addressId, userId: customerId, isActive: true },
        });
        if (!address) throw new AppError("NOT_FOUND");
        const area = await tx.zoneServiceArea.findFirst({
          where: { postalCode: address.postalCode, isActive: true, zone: { isActive: true } },
          include: { zone: true },
        });
        if (!area) throw new AppError("ADDRESS_NOT_SERVICEABLE");
        const addressSnapshot = bookingAddressSnapshotSchema.parse({
          schemaVersion: 1,
          label: address.label,
          addressType: address.addressType ?? null,
          recipientName: address.recipientName,
          phone: address.phone,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2,
          city: address.city,
          district: address.district ?? null,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          landmark: address.landmark,
          pickupInstructions: address.pickupInstructions ?? null,
        });
        const resolved = await resolveSelection(tx, input, new Date());
        const nextNum = await tx.$nextSequence("BookingNumberSequence");
        const bookingNumber = "BST-" + String(nextNum).padStart(8, "0");
        const created = await tx.booking.create({
          data: {
            bookingNumber,
            customerUserId: customerId,
            serviceZoneId: area.zoneId,
            sourceAddressId: address.id,
            addressSnapshot,
            status: "AWAITING_PAYMENT",
            subtotal: resolved.subtotal,
            discountAmount: "0.00",
            total: resolved.subtotal,
            currency: resolved.currency,
            idempotencyKey: key,
            requestFingerprint: hash,
            items: { createMany: { data: resolved.items } },
          },
          include: bookingInclude,
        });
        await tx.auditLog.create({
          data: {
            actorUserId: customerId,
            action: "BOOKING_CREATED",
            resourceType: "Booking",
            resourceId: created.id,
            zoneId: area.zoneId,
            requestId,
          },
        });
        return dto(created);
      },
      { maxWait: 30000, timeout: 30000 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await db.booking.findUnique({ where: unique, include: bookingInclude });
      if (raced) return sameRequest(raced, hash);
      throw new AppError("CONFLICT");
    }
    throw error;
  }
}

export async function listCustomerBookings(
  db: PrismaClient,
  customerId: string,
  page: number,
  pageSize: number,
  status?: Status,
) {
  const where = { customerUserId: customerId, ...(status ? { status } : {}) };
  const [rows, total] = await db.$transaction([
    db.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.booking.count({ where }),
  ]);
  return { items: rows.map((row) => dto(row)), pagination: { page, pageSize, total } };
}

export async function getCustomerBooking(db: PrismaClient, customerId: string, id: string) {
  const booking = await db.booking.findFirst({
    where: { id, customerUserId: customerId },
    include: bookingInclude,
  });
  if (!booking) throw new AppError("NOT_FOUND");
  return dto(booking);
}

export async function cancelCustomerBooking(
  db: PrismaClient,
  customerId: string,
  id: string,
  requestId: string,
) {
  return db.$transaction(async (tx) => {
    await tx.$lock(`booking:${id}`);
    const owned = await tx.booking.findFirst({ where: { id, customerUserId: customerId } });
    if (!owned) throw new AppError("NOT_FOUND");
    const activePayment = await tx.payment.findFirst({
      where: { bookingId: id, status: { in: ["CREATED", "PENDING"] } },
    });
    if (activePayment) throw new AppError("BOOKING_PAYMENT_PENDING");
    const changed = await tx.booking.updateMany({
      where: { id, customerUserId: customerId, status: { in: ["DRAFT", "AWAITING_PAYMENT"] } },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (!changed.count) {
      throw new AppError("BOOKING_NOT_CANCELLABLE");
    }
    const booking = await tx.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude });
    await tx.auditLog.create({
      data: {
        actorUserId: customerId,
        action: "BOOKING_CANCELLED",
        resourceType: "Booking",
        resourceId: id,
        zoneId: booking.serviceZoneId,
        requestId,
      },
    });
    return dto(booking);
  });
}

export async function listStaffBookings(
  db: PrismaClient,
  staffId: string,
  page: number,
  pageSize: number,
  status?: Status,
) {
  return listOperationalBookings(db, staffId, { page, pageSize, status });
}

export async function getStaffBooking(db: PrismaClient, staffId: string, id: string) {
  return getOperationalBooking(db, staffId, id);
}
