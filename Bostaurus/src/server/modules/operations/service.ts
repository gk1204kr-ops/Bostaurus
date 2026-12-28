import "server-only";
import { Prisma, type PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { loadAccess } from "@/server/auth/access";
import { authorize } from "@/server/authorization/policy";
import {
  bookingAddressSnapshotSchema,
  bookingDefinitionSnapshotSchema,
} from "@/server/modules/booking/schemas";
import type { AccessDto } from "@/contracts/access";
import type { BookingOperationsQuery, CustomerOperationsQuery } from "./schemas";

const staffBookingInclude = {
  serviceZone: { include: { serviceAreas: { where: { isActive: true } } } },
  customer: { include: { customerProfile: true } },
  items: { orderBy: { displayOrder: "asc" as const } },
  payments: { orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }] },
  shipment: {
    include: {
      events: {
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
      },
    },
  },
  samples: {
    include: {
      bookingItem: true,
      events: {
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
      },
    },
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
} satisfies Prisma.BookingInclude;

type StaffBooking = Prisma.BookingGetPayload<{ include: typeof staffBookingInclude }>;

async function operationsActor(db: PrismaClient, staffId: string, permission = "BOOKING:VIEW") {
  const actor = await loadAccess(db, staffId);
  authorize(actor, permission);
  return actor!;
}

function bookingZoneScope(actor: AccessDto): Prisma.BookingWhereInput {
  return actor.globalZoneAccess
    ? {}
    : { serviceZoneId: { in: actor.zones.map((zone) => zone.id) } };
}

function nestedBookingZoneScope(actor: AccessDto): Prisma.BookingWhereInput {
  return bookingZoneScope(actor);
}

function dateRange(query: Pick<BookingOperationsQuery, "dateFrom" | "dateTo">) {
  if (!query.dateFrom && !query.dateTo) return undefined;
  const range: Prisma.DateTimeFilter = {};
  if (query.dateFrom) range.gte = new Date(`${query.dateFrom}T00:00:00.000Z`);
  if (query.dateTo) {
    const exclusive = new Date(`${query.dateTo}T00:00:00.000Z`);
    exclusive.setUTCDate(exclusive.getUTCDate() + 1);
    range.lt = exclusive;
  }
  return range;
}

function paymentSummary(booking: StaffBooking) {
  const latest = booking.payments[0];
  const paid = booking.payments.find((payment) => payment.status === "PAID");
  return {
    status: paid ? "PAID" : (latest?.status ?? "NOT_STARTED"),
    attempts: booking.payments.length,
    paidAt: paid?.verifiedAt ?? null,
    latestFailureCode: latest?.failureCode ?? null,
    latestFailureReason: latest?.failureReason ?? null,
  };
}

export type OperationalException = {
  code: string;
  label: string;
  severity: "warning" | "critical";
};

function operationalExceptions(booking: StaffBooking): OperationalException[] {
  const exceptions: OperationalException[] = [];
  const latestPayment = booking.payments[0];
  if (booking.status === "AWAITING_PAYMENT") {
    exceptions.push({
      code: latestPayment?.status === "FAILED" ? "PAYMENT_FAILED" : "PAYMENT_PENDING",
      label: latestPayment?.status === "FAILED" ? "Payment failed" : "Payment pending",
      severity: latestPayment?.status === "FAILED" ? "critical" : "warning",
    });
  }
  if (booking.shipment?.status === "EXCEPTION")
    exceptions.push({
      code: "SHIPMENT_EXCEPTION",
      label: "Shipment exception",
      severity: "critical",
    });
  if (
    booking.shipment?.status === "DELIVERED" &&
    booking.samples.some((sample) => sample.status === "EXPECTED")
  )
    exceptions.push({
      code: "DELIVERED_NOT_RECEIVED",
      label: "Delivered but sample receipt is pending",
      severity: "critical",
    });
  if (
    booking.shipment &&
    ["PICKED_UP", "IN_TRANSIT", "DELIVERED"].includes(booking.shipment.status) &&
    !booking.shipment.trackingNumber
  )
    exceptions.push({
      code: "TRACKING_MISSING",
      label: "Tracking number is missing",
      severity: "warning",
    });
  const rejected = booking.samples.filter((sample) => sample.status === "REJECTED").length;
  if (rejected)
    exceptions.push({
      code: "SAMPLE_REJECTED",
      label: `${rejected} sample${rejected === 1 ? "" : "s"} rejected`,
      severity: "critical",
    });
  const address = bookingAddressSnapshotSchema.parse(booking.addressSnapshot);
  if (
    !booking.serviceZone.isActive ||
    !booking.serviceZone.serviceAreas.some((area) => area.postalCode === address.postalCode)
  )
    exceptions.push({
      code: "SERVICE_AREA_UNAVAILABLE",
      label: "Zone or service area is inactive",
      severity: "warning",
    });
  return exceptions;
}

function bookingDto(booking: StaffBooking) {
  const address = bookingAddressSnapshotSchema.parse(booking.addressSnapshot);
  const counts = { EXPECTED: 0, RECEIVED: 0, ACCEPTED: 0, REJECTED: 0 };
  for (const sample of booking.samples) counts[sample.status] += 1;
  return {
    id: booking.id,
    bookingNumber: booking.bookingNumber,
    status: booking.status,
    sourceAddressId: booking.sourceAddressId,
    address,
    zone: {
      id: booking.serviceZone.id,
      code: booking.serviceZone.code,
      name: booking.serviceZone.name,
      isActive: booking.serviceZone.isActive,
    },
    customer: {
      id: booking.customer.id,
      phone: booking.customer.phone,
      fullName: booking.customer.customerProfile?.fullName ?? booking.customer.name,
      email: booking.customer.customerProfile?.email ?? null,
    },
    subtotal: booking.subtotal.toFixed(2),
    discountAmount: booking.discountAmount.toFixed(2),
    total: booking.total.toFixed(2),
    currency: booking.currency,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    confirmedAt: booking.confirmedAt,
    cancelledAt: booking.cancelledAt,
    items: booking.items.map((item) => ({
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
    payment: paymentSummary(booking),
    payments: booking.payments.map((payment) => ({
      id: payment.id,
      provider: payment.provider,
      status: payment.status,
      amount: payment.amount.toFixed(2),
      currency: payment.currency,
      failureCode: payment.failureCode,
      failureReason: payment.failureReason,
      createdAt: payment.createdAt,
      verifiedAt: payment.verifiedAt,
    })),
    shipment: booking.shipment
      ? {
          id: booking.shipment.id,
          flow: booking.shipment.flow,
          status: booking.shipment.status,
          courierProvider: booking.shipment.courierProvider,
          trackingNumber: booking.shipment.trackingNumber,
          pickupReference: booking.shipment.pickupReference,
          scheduledPickupAt: booking.shipment.scheduledPickupAt,
          pickedUpAt: booking.shipment.pickedUpAt,
          dispatchedAt: booking.shipment.dispatchedAt,
          deliveredAt: booking.shipment.deliveredAt,
          receivedAt: booking.shipment.receivedAt,
          remarks: booking.shipment.remarks,
        }
      : null,
    samples: booking.samples.map((sample) => ({
      id: sample.id,
      sampleIdentifier: sample.sampleIdentifier,
      testCode: sample.bookingItem.testCodeSnapshot,
      testName: sample.bookingItem.testNameSnapshot,
      sampleType: { code: sample.sampleTypeCode, name: sample.sampleTypeName },
      status: sample.status,
      receivedAt: sample.receivedAt,
      condition: sample.condition,
      accessionNumber: sample.accessionNumber,
      barcode: sample.barcode,
      rejectionReason: sample.rejectionReason,
    })),
    sampleSummary: { total: booking.samples.length, ...counts },
    exceptions: operationalExceptions(booking),
  };
}

function bookingWhere(actor: AccessDto, query: BookingOperationsQuery): Prisma.BookingWhereInput {
  const search = query.search;
  const zoneIds = actor.globalZoneAccess
    ? query.zoneId
      ? [query.zoneId]
      : undefined
    : actor.zones.map((zone) => zone.id).filter((id) => !query.zoneId || id === query.zoneId);
  return {
    ...(zoneIds ? { serviceZoneId: { in: zoneIds } } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(dateRange(query) ? { createdAt: dateRange(query) } : {}),
    ...(query.paymentStatus ? { payments: { some: { status: query.paymentStatus } } } : {}),
    ...(query.logisticsMode || query.shipmentStatus
      ? {
          shipment: {
            is: {
              ...(query.logisticsMode ? { flow: query.logisticsMode } : {}),
              ...(query.shipmentStatus ? { status: query.shipmentStatus } : {}),
            },
          },
        }
      : {}),
    ...(query.sampleStatus ? { samples: { some: { status: query.sampleStatus } } } : {}),
    ...(search
      ? {
          OR: [
            { bookingNumber: { contains: search, mode: "insensitive" } },
            { customer: { is: { name: { contains: search, mode: "insensitive" } } } },
            { customer: { is: { phone: { contains: search } } } },
            {
              customer: {
                is: {
                  customerProfile: {
                    is: { fullName: { contains: search, mode: "insensitive" } },
                  },
                },
              },
            },
          ],
        }
      : {}),
  };
}

export async function listOperationalBookings(
  db: PrismaClient,
  staffId: string,
  query: BookingOperationsQuery,
) {
  const actor = await operationsActor(db, staffId);
  const where = bookingWhere(actor, query);
  const [rows, total] = await Promise.all([
    db.booking.findMany({
      where,
      include: staffBookingInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.booking.count({ where }),
  ]);
  return {
    items: rows.map(bookingDto),
    pagination: { page: query.page, pageSize: query.pageSize, total },
  };
}

type TimelineEvent = {
  id: string;
  source: "BOOKING" | "PAYMENT" | "SHIPMENT" | "SAMPLE";
  type: string;
  label: string;
  status: string | null;
  notes: string | null;
  at: Date;
  actor: { id: string; name: string; email: string | null } | null;
};

function eventLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
}

export async function getOperationalBooking(db: PrismaClient, staffId: string, id: string) {
  const actor = await operationsActor(db, staffId);
  const booking = await db.booking.findFirst({
    where: { id, ...bookingZoneScope(actor) },
    include: staffBookingInclude,
  });
  if (!booking) throw new AppError("NOT_FOUND");
  const resourceIds = [
    booking.id,
    ...booking.payments.map((payment) => payment.id),
    ...(booking.shipment ? [booking.shipment.id] : []),
    ...booking.samples.map((sample) => sample.id),
  ];
  const audits = await db.auditLog.findMany({
    where: {
      resourceId: { in: resourceIds },
      action: {
        in: [
          "BOOKING_CREATED",
          "BOOKING_CONFIRMED",
          "BOOKING_CANCELLED",
          "PAYMENT_ATTEMPT_CREATED",
          "PAYMENT_VERIFIED",
          "PAYMENT_FAILED",
        ],
      },
    },
    include: { actor: { select: { id: true, name: true, email: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const timeline: TimelineEvent[] = audits.map((audit) => ({
    id: `audit:${audit.id}`,
    source: audit.resourceType === "Payment" ? "PAYMENT" : "BOOKING",
    type: audit.action,
    label: eventLabel(audit.action),
    status: null,
    notes: null,
    at: audit.createdAt,
    actor: audit.actor,
  }));
  if (!timeline.some((event) => event.type === "BOOKING_CREATED"))
    timeline.push({
      id: `booking:${booking.id}:created`,
      source: "BOOKING",
      type: "BOOKING_CREATED",
      label: "Booking created",
      status: booking.status,
      notes: null,
      at: booking.createdAt,
      actor: null,
    });
  for (const event of booking.shipment?.events ?? [])
    timeline.push({
      id: `shipment:${event.id}`,
      source: "SHIPMENT",
      type: event.eventType,
      label: eventLabel(event.eventType),
      status: event.toStatus,
      notes: event.notes,
      at: event.createdAt,
      actor: event.actor,
    });
  for (const sample of booking.samples)
    for (const event of sample.events)
      timeline.push({
        id: `sample:${event.id}`,
        source: "SAMPLE",
        type: event.eventType,
        label: `${eventLabel(event.eventType)} · ${sample.sampleIdentifier}`,
        status: event.toStatus,
        notes: event.notes,
        at: event.createdAt,
        actor: event.actor,
      });
  timeline.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id));
  return { ...bookingDto(booking), timeline };
}

function customerBookingScope(actor: AccessDto, zoneId?: string): Prisma.BookingWhereInput {
  const permitted = actor.globalZoneAccess
    ? zoneId
      ? [zoneId]
      : undefined
    : actor.zones.map((zone) => zone.id).filter((id) => !zoneId || id === zoneId);
  return permitted ? { serviceZoneId: { in: permitted } } : {};
}

export async function listOperationalCustomers(
  db: PrismaClient,
  staffId: string,
  query: CustomerOperationsQuery,
) {
  const actor = await operationsActor(db, staffId);
  const visibleBooking = customerBookingScope(actor, query.zoneId);
  const where: Prisma.UserWhereInput = {
    accountType: "CUSTOMER",
    isStaff: false,
    bookings: { some: visibleBooking },
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { phone: { contains: query.search } },
            {
              customerProfile: {
                is: { fullName: { contains: query.search, mode: "insensitive" } },
              },
            },
            { customerProfile: { is: { email: { contains: query.search, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await db.$transaction([
    db.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        phone: true,
        isActive: true,
        createdAt: true,
        customerProfile: { select: { fullName: true, email: true } },
        _count: { select: { bookings: { where: visibleBooking } } },
        bookings: {
          where: visibleBooking,
          select: {
            id: true,
            createdAt: true,
            serviceZone: { select: { id: true, code: true, name: true } },
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 20,
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.user.count({ where }),
  ]);
  return {
    items: rows.map((customer) => ({
      id: customer.id,
      fullName: customer.customerProfile?.fullName ?? customer.name,
      phone: customer.phone,
      email: customer.customerProfile?.email ?? null,
      isActive: customer.isActive,
      createdAt: customer.createdAt,
      bookingCount: customer._count?.bookings ?? 0,
      lastBookingAt: customer.bookings[0]?.createdAt ?? null,
      zones: [
        ...new Map(
          customer.bookings.map((booking) => [booking.serviceZone.id, booking.serviceZone]),
        ).values(),
      ],
    })),
    pagination: { page: query.page, pageSize: query.pageSize, total },
  };
}

export async function getOperationalCustomer(
  db: PrismaClient,
  staffId: string,
  customerId: string,
  page = 1,
  pageSize = 30,
) {
  const actor = await operationsActor(db, staffId);
  const visibleBooking = customerBookingScope(actor);
  const customer = await db.user.findFirst({
    where: {
      id: customerId,
      accountType: "CUSTOMER",
      isStaff: false,
      bookings: { some: visibleBooking },
    },
    select: {
      id: true,
      name: true,
      phone: true,
      isActive: true,
      createdAt: true,
      customerProfile: { select: { fullName: true, email: true } },
    },
  });
  if (!customer) throw new AppError("NOT_FOUND");
  const allowedPostcodes = actor.globalZoneAccess
    ? undefined
    : (
        await db.zoneServiceArea.findMany({
          where: { zoneId: { in: actor.zones.map((zone) => zone.id) }, isActive: true },
          select: { postalCode: true },
        })
      ).map((area) => area.postalCode);
  const [addresses, bookings, bookingCount] = await db.$transaction([
    db.address.findMany({
      where: {
        userId: customerId,
        isActive: true,
        ...(allowedPostcodes ? { postalCode: { in: allowedPostcodes } } : {}),
      },
      select: {
        id: true,
        label: true,
        recipientName: true,
        phone: true,
        addressLine1: true,
        addressLine2: true,
        city: true,
        state: true,
        postalCode: true,
        country: true,
        landmark: true,
        isDefault: true,
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    db.booking.findMany({
      where: { customerUserId: customerId, ...visibleBooking },
      include: staffBookingInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.booking.count({ where: { customerUserId: customerId, ...visibleBooking } }),
  ]);
  return {
    id: customer.id,
    fullName: customer.customerProfile?.fullName ?? customer.name,
    phone: customer.phone,
    email: customer.customerProfile?.email ?? null,
    isActive: customer.isActive,
    createdAt: customer.createdAt,
    addresses,
    bookings: bookings.map(bookingDto),
    pagination: { page, pageSize, total: bookingCount },
  };
}

export async function getOperationsDashboard(db: PrismaClient, staffId: string) {
  const actor = await operationsActor(db, staffId, "DASHBOARD:VIEW");
  const bookingScope = bookingZoneScope(actor);
  const nestedScope = nestedBookingZoneScope(actor);
  const sampleScope: Prisma.SampleWhereInput = { booking: { is: nestedScope } };
  const labScope: Prisma.LabTestWhereInput = {
    bookingItem: { is: { booking: { is: nestedScope } } },
  };
  const isOperationsRole = actor.roles.some((role) => role === "SUPER_ADMIN" || role === "ADMIN");
  const [sampleCounts, acceptedAwaitingLab] = await Promise.all([
    Promise.all([
      db.sample.count({ where: { ...sampleScope, status: "EXPECTED" } }),
      db.sample.count({ where: { ...sampleScope, status: "RECEIVED" } }),
      db.sample.count({ where: { ...sampleScope, status: "REJECTED" } }),
    ]),
    db.labTest.count({ where: { ...labScope, status: "QUEUED" } }),
  ]);
  const metrics = [
    {
      key: "samplesAwaitingReceipt",
      label: "Samples pending receipt",
      value: sampleCounts[0],
      href: "/admin/samples?status=EXPECTED",
      tone: "neutral",
    },
    {
      key: "samplesAwaitingVerification",
      label: "Samples pending verification",
      value: sampleCounts[1],
      href: "/admin/lab-intake?queue=AWAITING_VERIFICATION",
      tone: sampleCounts[1] ? "warning" : "neutral",
    },
    {
      key: "rejectedSamples",
      label: "Rejected samples",
      value: sampleCounts[2],
      href: "/admin/samples?status=REJECTED",
      tone: sampleCounts[2] ? "critical" : "neutral",
    },
    {
      key: "acceptedAwaitingLab",
      label: "Accepted pending laboratory work",
      value: acceptedAwaitingLab,
      href: "/admin/laboratory?status=QUEUED",
      tone: "neutral",
    },
  ];
  if (isOperationsRole) {
    const [
      awaitingPayment,
      awaitingLogistics,
      pickupPending,
      awaitingDispatch,
      inTransit,
      delivered,
      shipmentException,
    ] = await Promise.all([
      db.booking.count({ where: { ...bookingScope, status: "AWAITING_PAYMENT" } }),
      db.booking.count({ where: { ...bookingScope, status: "CONFIRMED", shipment: { is: null } } }),
      db.shipment.count({
        where: {
          booking: { is: nestedScope },
          flow: "BOSTAURUS_PICKUP",
          status: "PICKUP_REQUESTED",
        },
      }),
      db.shipment.count({
        where: {
          booking: { is: nestedScope },
          status: { in: ["PICKUP_REQUESTED", "PICKUP_SCHEDULED", "PICKED_UP"] },
        },
      }),
      db.shipment.count({ where: { booking: { is: nestedScope }, status: "IN_TRANSIT" } }),
      db.shipment.count({ where: { booking: { is: nestedScope }, status: "DELIVERED" } }),
      db.shipment.count({ where: { booking: { is: nestedScope }, status: "EXCEPTION" } }),
    ]);
    metrics.unshift(
      {
        key: "awaitingPayment",
        label: "Bookings pending payment",
        value: awaitingPayment,
        href: "/admin/bookings?status=AWAITING_PAYMENT",
        tone: awaitingPayment ? "warning" : "neutral",
      },
      {
        key: "awaitingLogistics",
        label: "Confirmed pending logistics",
        value: awaitingLogistics,
        href: "/admin/bookings?status=CONFIRMED",
        tone: awaitingLogistics ? "warning" : "neutral",
      },
      {
        key: "pickupPending",
        label: "Pickup requests pending action",
        value: pickupPending,
        href: "/admin/pickup-requests?status=PICKUP_REQUESTED",
        tone: pickupPending ? "warning" : "neutral",
      },
      {
        key: "awaitingDispatch",
        label: "Shipments pending dispatch",
        value: awaitingDispatch,
        href: "/admin/shipments?queue=AWAITING_DISPATCH",
        tone: "neutral",
      },
      {
        key: "inTransit",
        label: "Shipments in transit",
        value: inTransit,
        href: "/admin/shipments?status=IN_TRANSIT",
        tone: "neutral",
      },
      {
        key: "deliveredNotReceived",
        label: "Delivered but not received",
        value: delivered,
        href: "/admin/shipments?status=DELIVERED",
        tone: delivered ? "critical" : "neutral",
      },
      {
        key: "shipmentExceptions",
        label: "Shipment exceptions",
        value: shipmentException,
        href: "/admin/shipments?status=EXCEPTION",
        tone: shipmentException ? "critical" : "neutral",
      },
    );
  }
  return {
    scope: actor.globalZoneAccess ? "GLOBAL" : "ASSIGNED_ACTIVE_ZONES",
    generatedAt: new Date(),
    metrics,
  };
}
