import "server-only";
import { Prisma, type PrismaClient, type ShipmentStatus } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { loadAccess } from "@/server/auth/access";
import { authorize } from "@/server/authorization/policy";
import {
  bookingAddressSnapshotSchema,
  bookingDefinitionSnapshotSchema,
} from "@/server/modules/booking/schemas";
import {
  acceptSampleSchema,
  ownCourierSchema,
  pickupRequestSchema,
  receiveSampleSchema,
  rejectSampleSchema,
  shipmentUpdateSchema,
  sampleStatusSchema,
  shipmentStatusSchema,
} from "./schemas";
import type { z } from "zod";
import type {
  SampleOperationsQuery,
  ShipmentOperationsQuery,
} from "@/server/modules/operations/schemas";
import { createLabTestForAcceptedSampleTransaction } from "@/server/modules/laboratory/service";

const shipmentInclude = {
  booking: {
    include: {
      serviceZone: true,
      customer: { include: { customerProfile: true } },
      samples: { include: { bookingItem: true }, orderBy: { createdAt: "asc" as const } },
    },
  },
  events: {
    include: { actor: { select: { id: true, name: true, email: true } } },
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
} satisfies Prisma.ShipmentInclude;
type ShipmentRecord = Prisma.ShipmentGetPayload<{ include: typeof shipmentInclude }>;

const sampleInclude = {
  booking: {
    include: {
      serviceZone: true,
      customer: { include: { customerProfile: true } },
      shipment: true,
    },
  },
  bookingItem: true,
  events: {
    include: { actor: { select: { id: true, name: true, email: true } } },
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
} satisfies Prisma.SampleInclude;
type SampleRecord = Prisma.SampleGetPayload<{ include: typeof sampleInclude }>;
type ShipmentStatusInput = z.infer<typeof shipmentStatusSchema>;
type SampleStatusInput = z.infer<typeof sampleStatusSchema>;

function sampleDto(
  sample: SampleRecord | ShipmentRecord["booking"]["samples"][number],
  internal = false,
) {
  const base = {
    id: sample.id,
    bookingId: sample.bookingId,
    bookingItemId: sample.bookingItemId,
    testCode: sample.bookingItem.testCodeSnapshot,
    testName: sample.bookingItem.testNameSnapshot,
    sampleIdentifier: sample.sampleIdentifier,
    sampleType: { code: sample.sampleTypeCode, name: sample.sampleTypeName },
    specimenContainer: sample.specimenContainer,
    requiredQuantity: sample.requiredQuantity?.toFixed(3) ?? null,
    quantityUnit: sample.quantityUnit,
    collectionRequirements: sample.collectionRequirements,
    collectedAt: sample.collectedAt,
    receivedAt: sample.receivedAt,
    status: sample.status,
    createdAt: sample.createdAt,
    updatedAt: sample.updatedAt,
  };
  return {
    ...base,
    rejectionReason: sample.rejectionReason,
    accessionNumber: sample.accessionNumber,
    receivedQuantity: internal ? (sample.receivedQuantity?.toFixed(3) ?? null) : undefined,
    condition: internal ? sample.condition : undefined,
    barcode: internal ? sample.barcode : undefined,
    notes: internal ? sample.notes : undefined,
    events:
      internal && Array.isArray((sample as SampleRecord).events)
        ? (sample as SampleRecord).events.map((event) => ({
            id: event.id,
            eventType: event.eventType,
            fromStatus: event.fromStatus,
            toStatus: event.toStatus,
            notes: event.notes,
            createdAt: event.createdAt,
            actor: event.actor,
          }))
        : undefined,
    ...(internal && "booking" in sample
      ? {
          bookingNumber: sample.booking.bookingNumber,
          shipmentStatus: sample.booking.shipment?.status ?? null,
          zone: {
            id: sample.booking.serviceZone.id,
            code: sample.booking.serviceZone.code,
            name: sample.booking.serviceZone.name,
          },
          customer: {
            id: sample.booking.customer.id,
            phone: sample.booking.customer.phone,
            fullName:
              sample.booking.customer.customerProfile?.fullName ?? sample.booking.customer.name,
          },
        }
      : {}),
  };
}

function shipmentDto(shipment: ShipmentRecord, internal = false) {
  return {
    id: shipment.id,
    bookingId: shipment.bookingId,
    bookingNumber: shipment.booking.bookingNumber,
    flow: shipment.flow,
    status: shipment.status,
    courierProvider: shipment.courierProvider,
    trackingNumber: shipment.trackingNumber,
    pickupReference: shipment.pickupReference,
    scheduledPickupAt: shipment.scheduledPickupAt,
    pickedUpAt: shipment.pickedUpAt,
    dispatchedAt: shipment.dispatchedAt,
    deliveredAt: shipment.deliveredAt,
    receivedAt: shipment.receivedAt,
    remarks: shipment.remarks,
    pickupOverdue:
      shipment.status === "PICKUP_SCHEDULED" &&
      shipment.scheduledPickupAt !== null &&
      shipment.scheduledPickupAt.getTime() < Date.now(),
    createdAt: shipment.createdAt,
    updatedAt: shipment.updatedAt,
    zone: {
      id: shipment.booking.serviceZone.id,
      code: shipment.booking.serviceZone.code,
      name: shipment.booking.serviceZone.name,
    },
    samples: shipment.booking.samples.map((sample) => sampleDto(sample, internal)),
    ...(internal
      ? {
          customer: {
            id: shipment.booking.customer.id,
            phone: shipment.booking.customer.phone,
            fullName:
              shipment.booking.customer.customerProfile?.fullName ?? shipment.booking.customer.name,
          },
          events: shipment.events.map((event) => ({
            id: event.id,
            eventType: event.eventType,
            fromStatus: event.fromStatus,
            toStatus: event.toStatus,
            notes: event.notes,
            createdAt: event.createdAt,
            actor: event.actor,
          })),
        }
      : {}),
  };
}

async function lockBooking(tx: Prisma.TransactionClient, bookingId: string) {
  await tx.$lock(`logistics-booking:${bookingId}`);
}

async function paidBooking(tx: Prisma.TransactionClient, bookingId: string, customerId?: string) {
  const booking = await tx.booking.findFirst({
    where: { id: bookingId, ...(customerId ? { customerUserId: customerId } : {}) },
    include: { items: { orderBy: { displayOrder: "asc" } }, payments: true },
  });
  if (!booking) throw new AppError("NOT_FOUND");
  if (
    !["CONFIRMED", "IN_PROGRESS"].includes(booking.status) ||
    !booking.payments.some((payment) => payment.status === "PAID")
  )
    throw new AppError("LOGISTICS_NOT_AVAILABLE");
  return booking;
}

async function initializeSamples(
  tx: Prisma.TransactionClient,
  booking: Awaited<ReturnType<typeof paidBooking>>,
) {
  for (const item of booking.items) {
    const definition = bookingDefinitionSnapshotSchema.parse(item.definitionSnapshot);
    const exists = await tx.sample.findUnique({ where: { bookingItemId: item.id } });
    if (exists) continue;
    const seqNum = await tx.$nextSequence("SampleIdentifierSequence");
    await tx.sample.create({
      data: {
        bookingId: booking.id,
        bookingItemId: item.id,
        sampleIdentifier: `BST-SMP-${String(seqNum).padStart(10, "0")}`,
        sampleTypeCode: definition.sampleType.code,
        sampleTypeName: definition.sampleType.name,
        requiredQuantity: definition.sampleQuantity,
        quantityUnit: definition.sampleQuantityUnit,
        collectionRequirements: definition.customerInstructions ?? definition.sampleInstructions,
      },
    });
  }
}

async function availability(
  tx: Prisma.TransactionClient,
  booking: Awaited<ReturnType<typeof paidBooking>>,
) {
  const address = bookingAddressSnapshotSchema.parse(booking.addressSnapshot);
  return tx.zoneServiceArea.findFirst({
    where: {
      zoneId: booking.serviceZoneId,
      postalCode: address.postalCode,
      isActive: true,
    },
  });
}

async function readShipment(tx: Prisma.TransactionClient, bookingId: string) {
  return tx.shipment.findUnique({ where: { bookingId }, include: shipmentInclude });
}

export async function getCustomerLogistics(
  db: PrismaClient,
  customerId: string,
  bookingId: string,
) {
  const booking = await db.booking.findFirst({
    where: { id: bookingId, customerUserId: customerId },
    include: {
      shipment: { include: shipmentInclude },
      samples: { include: { bookingItem: true } },
      payments: { select: { status: true } },
    },
  });
  if (!booking) throw new AppError("NOT_FOUND");
  const address = bookingAddressSnapshotSchema.parse(booking.addressSnapshot);
  const area = await db.zoneServiceArea.findFirst({
    where: { zoneId: booking.serviceZoneId, postalCode: address.postalCode, isActive: true },
  });
  return {
    available:
      ["CONFIRMED", "IN_PROGRESS"].includes(booking.status) &&
      booking.payments.some((payment) => payment.status === "PAID"),
    customerArrangedCourierAvailable: area?.customerArrangedCourierAvailable ?? false,
    bostaurusPickupAvailable: area?.bostaurusPickupAvailable ?? false,
    shipment: booking.shipment ? shipmentDto(booking.shipment) : null,
    samples: booking.shipment
      ? booking.shipment.booking.samples.map((sample) => sampleDto(sample))
      : booking.samples.map((sample) => sampleDto(sample)),
  };
}

export async function createOwnCourierShipment(
  db: PrismaClient,
  customerId: string,
  bookingId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(ownCourierSchema, raw);
  if (input.dispatchedAt.getTime() > Date.now() + 5 * 60 * 1000)
    throw new AppError("VALIDATION_ERROR");
  try {
    return await db.$transaction(
      async (tx) => {
        await lockBooking(tx, bookingId);
        const booking = await paidBooking(tx, bookingId, customerId);
        const existing = await readShipment(tx, bookingId);
        if (existing) {
          if (
            existing.flow === "CUSTOMER_COURIER" &&
            existing.trackingNumber === input.trackingNumber &&
            existing.courierProvider === input.courierProvider
          )
            return shipmentDto(existing);
          throw new AppError("LOGISTICS_ALREADY_SELECTED");
        }
        const area = await availability(tx, booking);
        if (!area?.customerArrangedCourierAvailable)
          throw new AppError("LOGISTICS_FLOW_UNAVAILABLE");
        await initializeSamples(tx, booking);
        const shipment = await tx.shipment.create({
          data: {
            bookingId,
            flow: "CUSTOMER_COURIER",
            status: "IN_TRANSIT",
            courierProvider: input.courierProvider,
            trackingNumber: input.trackingNumber,
            dispatchedAt: input.dispatchedAt,
            remarks: input.remarks,
            events: {
              create: [
                {
                  actorUserId: customerId,
                  eventType: "SHIPMENT_CREATED",
                  toStatus: "IN_TRANSIT",
                  notes: "Customer-arranged courier",
                },
                {
                  actorUserId: customerId,
                  eventType: "DISPATCHED",
                  fromStatus: "IN_TRANSIT",
                  toStatus: "IN_TRANSIT",
                  notes: input.remarks,
                },
              ],
            },
          },
          include: shipmentInclude,
        });
        await tx.sample.updateMany({
          where: { bookingId, collectedAt: null },
          data: { collectedAt: input.dispatchedAt },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: customerId,
            action: "CUSTOMER_COURIER_DISPATCHED",
            resourceType: "Shipment",
            resourceId: shipment.id,
            zoneId: booking.serviceZoneId,
            requestId,
          },
        });
        return shipmentDto(
          await tx.shipment.findUniqueOrThrow({
            where: { id: shipment.id },
            include: shipmentInclude,
          }),
        );
      },
      { maxWait: 30000, timeout: 30000 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      throw new AppError("CONFLICT");
    throw error;
  }
}

export async function requestBostaurusPickup(
  db: PrismaClient,
  customerId: string,
  bookingId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(pickupRequestSchema, raw);
  return db.$transaction(
    async (tx) => {
      await lockBooking(tx, bookingId);
      const booking = await paidBooking(tx, bookingId, customerId);
      const existing = await readShipment(tx, bookingId);
      if (existing) {
        if (existing.flow === "BOSTAURUS_PICKUP") return shipmentDto(existing);
        throw new AppError("LOGISTICS_ALREADY_SELECTED");
      }
      const area = await availability(tx, booking);
      if (!area?.bostaurusPickupAvailable) throw new AppError("LOGISTICS_FLOW_UNAVAILABLE");
      await initializeSamples(tx, booking);
      const shipment = await tx.shipment.create({
        data: {
          bookingId,
          flow: "BOSTAURUS_PICKUP",
          status: "PICKUP_REQUESTED",
          remarks: input.remarks,
          events: {
            create: [
              {
                actorUserId: customerId,
                eventType: "PICKUP_REQUESTED",
                toStatus: "PICKUP_REQUESTED",
                notes: input.remarks,
              },
            ],
          },
        },
        include: shipmentInclude,
      });
      await tx.auditLog.create({
        data: {
          actorUserId: customerId,
          action: "PICKUP_REQUESTED",
          resourceType: "Shipment",
          resourceId: shipment.id,
          zoneId: booking.serviceZoneId,
          requestId,
        },
      });
      return shipmentDto(shipment);
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

async function staffActor(
  db: PrismaClient,
  staffId: string,
  permission: "LOGISTICS:VIEW" | "LOGISTICS:MANAGE" | "SAMPLE:INTAKE",
) {
  const actor = await loadAccess(db, staffId);
  authorize(actor, permission);
  return actor!;
}

function zoneWhere(actor: Awaited<ReturnType<typeof staffActor>>) {
  return actor.globalZoneAccess
    ? {}
    : { booking: { serviceZoneId: { in: actor.zones.map((zone) => zone.id) } } };
}

function selectedShipmentZoneWhere(
  actor: Awaited<ReturnType<typeof staffActor>>,
  zoneId?: string,
): Prisma.ShipmentWhereInput {
  const ids = actor.globalZoneAccess
    ? zoneId
      ? [zoneId]
      : undefined
    : actor.zones.map((zone) => zone.id).filter((id) => !zoneId || id === zoneId);
  return ids ? { booking: { is: { serviceZoneId: { in: ids } } } } : {};
}

function selectedSampleZoneWhere(
  actor: Awaited<ReturnType<typeof staffActor>>,
  zoneId?: string,
): Prisma.SampleWhereInput {
  const ids = actor.globalZoneAccess
    ? zoneId
      ? [zoneId]
      : undefined
    : actor.zones.map((zone) => zone.id).filter((id) => !zoneId || id === zoneId);
  return ids ? { booking: { is: { serviceZoneId: { in: ids } } } } : {};
}

export function shipmentQueueFilter(
  queue: ShipmentOperationsQuery["queue"],
  now = new Date(),
): Prisma.ShipmentWhereInput {
  if (queue === "PICKUP_OVERDUE")
    return { status: "PICKUP_SCHEDULED", scheduledPickupAt: { lt: now } };
  if (queue === "AWAITING_DISPATCH")
    return { status: { in: ["PICKUP_REQUESTED", "PICKUP_SCHEDULED", "PICKED_UP"] } };
  if (queue === "IN_TRANSIT") return { status: "IN_TRANSIT" };
  if (queue === "DELIVERED") return { status: "DELIVERED" };
  if (queue === "EXCEPTION") return { status: "EXCEPTION" };
  return {};
}

export async function listStaffShipments(
  db: PrismaClient,
  staffId: string,
  page: number,
  pageSize: number,
  flow?: "CUSTOMER_COURIER" | "BOSTAURUS_PICKUP",
  status?: ShipmentStatusInput,
  options: Pick<ShipmentOperationsQuery, "search" | "zoneId" | "queue"> = {},
) {
  const actor = await staffActor(db, staffId, "LOGISTICS:VIEW");
  const where: Prisma.ShipmentWhereInput = {
    ...selectedShipmentZoneWhere(actor, options.zoneId),
    ...(flow ? { flow } : {}),
    ...(status ? { status } : shipmentQueueFilter(options.queue)),
    ...(options.search
      ? {
          OR: [
            { trackingNumber: { contains: options.search, mode: "insensitive" } },
            { pickupReference: { contains: options.search, mode: "insensitive" } },
            { courierProvider: { contains: options.search, mode: "insensitive" } },
            {
              booking: { is: { bookingNumber: { contains: options.search, mode: "insensitive" } } },
            },
            {
              booking: {
                is: {
                  customer: { is: { name: { contains: options.search, mode: "insensitive" } } },
                },
              },
            },
            { booking: { is: { customer: { is: { phone: { contains: options.search } } } } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await db.$transaction([
    db.shipment.findMany({
      where,
      include: shipmentInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.shipment.count({ where }),
  ]);
  return {
    items: rows.map((row) => shipmentDto(row, true)),
    pagination: { page, pageSize, total },
  };
}

export async function getStaffShipment(db: PrismaClient, staffId: string, id: string) {
  const actor = await staffActor(db, staffId, "LOGISTICS:VIEW");
  const shipment = await db.shipment.findFirst({
    where: { id, ...zoneWhere(actor) },
    include: shipmentInclude,
  });
  if (!shipment) throw new AppError("NOT_FOUND");
  return shipmentDto(shipment, true);
}

const transitions: Record<ShipmentStatus, ShipmentStatus[]> = {
  PICKUP_REQUESTED: ["PICKUP_SCHEDULED", "CANCELLED", "EXCEPTION"],
  PICKUP_SCHEDULED: ["PICKED_UP", "CANCELLED", "EXCEPTION"],
  PICKED_UP: ["IN_TRANSIT", "EXCEPTION"],
  IN_TRANSIT: ["DELIVERED", "EXCEPTION"],
  DELIVERED: ["RECEIVED", "EXCEPTION"],
  RECEIVED: [],
  CANCELLED: [],
  EXCEPTION: ["IN_TRANSIT", "CANCELLED"],
};

export async function updateStaffShipment(
  db: PrismaClient,
  staffId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(shipmentUpdateSchema, raw);
  const actor = await staffActor(db, staffId, "LOGISTICS:MANAGE");
  try {
    return await db.$transaction(
      async (tx) => {
        const visible = await tx.shipment.findFirst({ where: { id, ...zoneWhere(actor) } });
        if (!visible) throw new AppError("NOT_FOUND");
        await lockBooking(tx, visible.bookingId);
        const current = await tx.shipment.findUniqueOrThrow({ where: { id } });
        if (!transitions[current.status].includes(input.status))
          throw new AppError("INVALID_LOGISTICS_TRANSITION");
        if (
          input.status === "PICKUP_SCHEDULED" &&
          (!input.courierProvider || !input.pickupReference || !input.scheduledPickupAt)
        )
          throw new AppError("VALIDATION_ERROR");
        if (input.status === "PICKED_UP" && (!input.trackingNumber || !input.pickedUpAt))
          throw new AppError("VALIDATION_ERROR");
        if (input.status === "DELIVERED" && !input.deliveredAt)
          throw new AppError("VALIDATION_ERROR");
        const updated = await tx.shipment.update({
          where: { id },
          data: {
            status: input.status,
            courierProvider: input.courierProvider,
            trackingNumber: input.trackingNumber,
            pickupReference: input.pickupReference,
            scheduledPickupAt: input.scheduledPickupAt,
            pickedUpAt: input.pickedUpAt,
            dispatchedAt: input.dispatchedAt,
            deliveredAt: input.deliveredAt,
            ...(input.status === "RECEIVED" ? { receivedAt: input.deliveredAt ?? new Date() } : {}),
            remarks: input.remarks,
            events: {
              create: {
                actorUserId: staffId,
                eventType: input.status,
                fromStatus: current.status,
                toStatus: input.status,
                notes: input.remarks,
              },
            },
          },
          include: shipmentInclude,
        });
        await tx.auditLog.create({
          data: {
            actorUserId: staffId,
            action: "SHIPMENT_STATUS_UPDATED",
            resourceType: "Shipment",
            resourceId: id,
            zoneId: updated.booking.serviceZoneId,
            requestId,
            metadata: { fromStatus: current.status, toStatus: input.status },
          },
        });
        return shipmentDto(updated, true);
      },
      { maxWait: 30000, timeout: 30000 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      throw new AppError("CONFLICT");
    throw error;
  }
}

export async function listStaffSamples(
  db: PrismaClient,
  staffId: string,
  page: number,
  pageSize: number,
  status?: SampleStatusInput,
  options: Pick<SampleOperationsQuery, "search" | "zoneId" | "queue"> = {},
) {
  const actor = await staffActor(db, staffId, "SAMPLE:INTAKE");
  const queueStatus =
    options.queue === "EXPECTED"
      ? (["EXPECTED"] as SampleStatusInput[])
      : options.queue === "AWAITING_VERIFICATION"
        ? (["RECEIVED"] as SampleStatusInput[])
        : options.queue === "RECENT_DECISIONS"
          ? (["ACCEPTED", "REJECTED"] as SampleStatusInput[])
          : undefined;
  const recent = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const where: Prisma.SampleWhereInput = {
    ...selectedSampleZoneWhere(actor, options.zoneId),
    ...(status ? { status } : queueStatus ? { status: { in: queueStatus } } : {}),
    ...(options.queue === "RECENT_DECISIONS" ? { updatedAt: { gte: recent } } : {}),
    ...(options.search
      ? {
          OR: [
            { sampleIdentifier: { contains: options.search, mode: "insensitive" } },
            { accessionNumber: { contains: options.search, mode: "insensitive" } },
            { barcode: { contains: options.search, mode: "insensitive" } },
            {
              booking: { is: { bookingNumber: { contains: options.search, mode: "insensitive" } } },
            },
            {
              bookingItem: {
                is: { testNameSnapshot: { contains: options.search, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
  };
  const [rows, total] = await db.$transaction([
    db.sample.findMany({
      where,
      include: sampleInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.sample.count({ where }),
  ]);
  return { items: rows.map((row) => sampleDto(row, true)), pagination: { page, pageSize, total } };
}

export async function getStaffSample(db: PrismaClient, staffId: string, id: string) {
  const actor = await staffActor(db, staffId, "SAMPLE:INTAKE");
  const sample = await db.sample.findFirst({
    where: { id, ...zoneWhere(actor) },
    include: sampleInclude,
  });
  if (!sample) throw new AppError("NOT_FOUND");
  return sampleDto(sample, true);
}

export async function receiveSample(
  db: PrismaClient,
  staffId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(receiveSampleSchema, raw);
  const receivedAt = input.receivedAt ?? new Date();
  if (receivedAt.getTime() > Date.now() + 5 * 60 * 1000) throw new AppError("VALIDATION_ERROR");
  const actor = await staffActor(db, staffId, "SAMPLE:INTAKE");
  return db.$transaction(
    async (tx) => {
      const visible = await tx.sample.findFirst({ where: { id, ...zoneWhere(actor) } });
      if (!visible) throw new AppError("NOT_FOUND");
      await lockBooking(tx, visible.bookingId);
      const current = await tx.sample.findUniqueOrThrow({ where: { id }, include: sampleInclude });
      if (current.status !== "EXPECTED") throw new AppError("SAMPLE_NOT_READY");
      if (
        !current.booking.shipment ||
        !["IN_TRANSIT", "DELIVERED", "RECEIVED"].includes(current.booking.shipment.status)
      )
        throw new AppError("SAMPLE_NOT_READY");
      const updated = await tx.sample.update({
        where: { id },
        data: {
          status: "RECEIVED",
          receivedAt,
          receivedQuantity: input.receivedQuantity,
          condition: input.condition,
          specimenContainer: input.specimenContainer,
          notes: input.notes,
          events: {
            create: {
              actorUserId: staffId,
              eventType: "SAMPLE_RECEIVED",
              fromStatus: current.status,
              toStatus: "RECEIVED",
              notes: input.notes,
            },
          },
        },
        include: sampleInclude,
      });
      const remaining = await tx.sample.count({
        where: { bookingId: current.bookingId, status: "EXPECTED" },
      });
      if (
        !remaining &&
        updated.booking.shipment &&
        updated.booking.shipment.status !== "RECEIVED"
      ) {
        const previous = updated.booking.shipment.status;
        await tx.shipment.update({
          where: { id: updated.booking.shipment.id },
          data: {
            status: "RECEIVED",
            receivedAt,
            events: {
              create: {
                actorUserId: staffId,
                eventType: "SAMPLES_RECEIVED",
                fromStatus: previous,
                toStatus: "RECEIVED",
              },
            },
          },
        });
      }
      if (updated.booking.status === "CONFIRMED") {
        await tx.booking.update({
          where: { id: current.bookingId },
          data: { status: "IN_PROGRESS" },
        });
      }
      await tx.auditLog.create({
        data: {
          actorUserId: staffId,
          action: "SAMPLE_RECEIVED",
          resourceType: "Sample",
          resourceId: id,
          zoneId: updated.booking.serviceZoneId,
          requestId,
        },
      });
      return sampleDto(updated, true);
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

async function generatedAccession(tx: Prisma.TransactionClient) {
  const seqNum = await tx.$nextSequence("AccessionNumberSequence");
  const serial = String(seqNum).padStart(10, "0");
  const year = new Date().getUTCFullYear();
  return { accessionNumber: `BST-ACC-${year}-${serial}`, barcode: `BST${year}${serial}` };
}

export async function acceptSample(
  db: PrismaClient,
  staffId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(acceptSampleSchema, raw);
  const actor = await staffActor(db, staffId, "SAMPLE:INTAKE");
  try {
    return await db.$transaction(
      async (tx) => {
        const visible = await tx.sample.findFirst({ where: { id, ...zoneWhere(actor) } });
        if (!visible) throw new AppError("NOT_FOUND");
        await lockBooking(tx, visible.bookingId);
        const current = await tx.sample.findUniqueOrThrow({
          where: { id },
          include: sampleInclude,
        });
        if (current.status !== "RECEIVED") throw new AppError("SAMPLE_NOT_READY");
        const generated = await generatedAccession(tx);
        const accessionNumber = input.accessionNumber ?? generated.accessionNumber;
        const barcode = input.barcode ?? generated.barcode;
        const acceptedAt = new Date();
        const updated = await tx.sample.update({
          where: { id },
          data: {
            status: "ACCEPTED",
            accessionNumber,
            barcode,
            notes: input.notes,
            events: {
              create: [
                {
                  actorUserId: staffId,
                  eventType: "ACCESSION_CREATED",
                  fromStatus: "RECEIVED",
                  toStatus: "RECEIVED",
                  notes: accessionNumber,
                  createdAt: acceptedAt,
                },
                {
                  actorUserId: staffId,
                  eventType: "SAMPLE_ACCEPTED",
                  fromStatus: "RECEIVED",
                  toStatus: "ACCEPTED",
                  notes: input.notes,
                  createdAt: acceptedAt,
                },
              ],
            },
          },
          include: sampleInclude,
        });
        await createLabTestForAcceptedSampleTransaction(tx, id, staffId, acceptedAt, requestId);
        await tx.auditLog.create({
          data: {
            actorUserId: staffId,
            action: "SAMPLE_ACCEPTED",
            resourceType: "Sample",
            resourceId: id,
            zoneId: updated.booking.serviceZoneId,
            requestId,
            metadata: { accessionNumber },
          },
        });
        return sampleDto(updated, true);
      },
      { maxWait: 30000, timeout: 30000 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      throw new AppError("CONFLICT");
    throw error;
  }
}

export async function rejectSample(
  db: PrismaClient,
  staffId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(rejectSampleSchema, raw);
  const actor = await staffActor(db, staffId, "SAMPLE:INTAKE");
  return db.$transaction(
    async (tx) => {
      const visible = await tx.sample.findFirst({ where: { id, ...zoneWhere(actor) } });
      if (!visible) throw new AppError("NOT_FOUND");
      await lockBooking(tx, visible.bookingId);
      const current = await tx.sample.findUniqueOrThrow({ where: { id }, include: sampleInclude });
      if (current.status !== "RECEIVED") throw new AppError("SAMPLE_NOT_READY");
      const updated = await tx.sample.update({
        where: { id },
        data: {
          status: "REJECTED",
          rejectionReason: input.rejectionReason,
          notes: input.notes,
          events: {
            create: {
              actorUserId: staffId,
              eventType: "SAMPLE_REJECTED",
              fromStatus: "RECEIVED",
              toStatus: "REJECTED",
              notes: input.rejectionReason,
            },
          },
        },
        include: sampleInclude,
      });
      await tx.auditLog.create({
        data: {
          actorUserId: staffId,
          action: "SAMPLE_REJECTED",
          resourceType: "Sample",
          resourceId: id,
          zoneId: updated.booking.serviceZoneId,
          requestId,
          metadata: { reason: input.rejectionReason },
        },
      });
      return sampleDto(updated, true);
    },
    { maxWait: 30000, timeout: 30000 },
  );
}
