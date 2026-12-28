import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import type { AccessDto } from "@/contracts/access";
import { loadAccess } from "@/server/auth/access";
import { authorize } from "@/server/authorization/policy";
import { AppError } from "@/server/api/errors";
import type { IconName } from "@/components/ui/icon";

export type Distribution = { key: string; label: string; value: number };
export type DashboardTask = {
  id: string;
  title: string;
  reference: string;
  bookingNumber: string;
  createdAt: Date;
  priority: "HIGH" | "MEDIUM" | "LOW";
  href: string;
};
type Activity = {
  id: string;
  title: string;
  reference: string;
  at: Date;
  href: string;
  icon: IconName;
};
type Metric = { label: string; value: number; href: string; icon: IconName; note: string };
type ZoneRow = {
  id: string;
  name: string;
  activeBookings: number;
  pickups: number;
  shipments: number;
  awaitingIntake: number;
  labWorkload: number;
};
const DAY = 86_400_000;
const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\bawaiting\b/g, "pending")
    .replace(/^./, (c) => c.toUpperCase());
const distribution = (rows: { status: string; _count: { _all: number } }[]) =>
  rows.map((row) => ({ key: row.status, label: label(row.status), value: row._count._all }));
const total = (rows: Distribution[]) => rows.reduce((sum, row) => sum + row.value, 0);
const count = (rows: Distribution[], key: string) =>
  rows.find((row) => row.key === key)?.value ?? 0;

/** Read-only dashboard composition. Every domain uses the existing authorization policy. */
export async function getAdminDashboard(
  db: PrismaClient,
  staffId: string,
  days: 7 | 30 | 90 = 7,
  preloadedAccess?: AccessDto,
) {
  const actor = preloadedAccess ?? (await loadAccess(db, staffId));
  authorize(actor, "DASHBOARD:VIEW");
  const access = actor!;
  const can = (permission: string) => {
    try {
      authorize(access, permission);
      return true;
    } catch (error) {
      if (error instanceof AppError && error.code === "FORBIDDEN") return false;
      throw error;
    }
  };
  const allowed = {
    bookings: can("BOOKING:VIEW"),
    payments: can("PAYMENT:VIEW"),
    logistics: can("LOGISTICS:VIEW"),
    samples: can("SAMPLE:INTAKE"),
    laboratory: can("LAB_TEST:VIEW"),
    reports: can("REPORT:VIEW"),
  };
  const zoneIds = access.zones.filter((zone) => zone.isActive).map((zone) => zone.id);
  const bookingScope: Prisma.BookingWhereInput = access.globalZoneAccess
    ? {}
    : { serviceZoneId: { in: zoneIds } };
  const sampleScope: Prisma.SampleWhereInput = { booking: { is: bookingScope } };
  const shipmentScope: Prisma.ShipmentWhereInput = { booking: { is: bookingScope } };
  const labScope: Prisma.LabTestWhereInput = {
    bookingItem: { is: { booking: { is: bookingScope } } },
  };
  const reportScope: Prisma.ReportWhereInput = { booking: { is: bookingScope } };

  const scopedBookingIds = access.globalZoneAccess
    ? null
    : zoneIds.length
      ? (
          await db.booking.findMany({
            where: { serviceZoneId: { in: zoneIds } },
            select: { id: true },
          })
        ).map((b) => b.id)
      : [];

  const generatedAt = new Date();
  const from = new Date(
    Date.UTC(generatedAt.getUTCFullYear(), generatedAt.getUTCMonth(), generatedAt.getUTCDate()) -
      (days - 1) * DAY,
  );
  const recentOrder = [{ createdAt: "desc" as const }, { id: "desc" as const }];
  const oldestOrder = [{ createdAt: "asc" as const }, { id: "asc" as const }];
  const bookingReference = {
    bookingNumber: true,
    customer: { select: { name: true, customerProfile: { select: { fullName: true } } } },
  } as const;

  const zoneRowsQuery = async (): Promise<ZoneRow[]> => {
    const visibleZones = await db.zone.findMany({
      where: access.globalZoneAccess
        ? {}
        : zoneIds.length
          ? { id: { in: zoneIds }, isActive: true }
          : { id: { in: [] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    if (!visibleZones.length) return [];
    const visibleZoneIds = visibleZones.map((z) => z.id);
    const [activeBookingRows, shipmentZoneRows, sampleZoneRows, labZoneRows] = await Promise.all([
      allowed.bookings
        ? db.$aggregateRaw<{ _id: string; n: number }>("Booking", [
            {
              $match: {
                serviceZoneId: { $in: visibleZoneIds },
                status: { $in: ["AWAITING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
              },
            },
            { $group: { _id: "$serviceZoneId", n: { $sum: 1 } } },
          ])
        : [],
      allowed.logistics
        ? db.$aggregateRaw<{ _id: string; pickups: number; n: number }>("Shipment", [
            {
              $lookup: {
                from: "Booking",
                localField: "bookingId",
                foreignField: "_id",
                as: "booking",
              },
            },
            { $unwind: "$booking" },
            { $match: { "booking.serviceZoneId": { $in: visibleZoneIds } } },
            {
              $group: {
                _id: "$booking.serviceZoneId",
                pickups: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$flow", "BOSTAURUS_PICKUP"] },
                          { $in: ["$status", ["PICKUP_REQUESTED", "PICKUP_SCHEDULED"]] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                n: {
                  $sum: {
                    $cond: [{ $not: [{ $in: ["$status", ["RECEIVED", "CANCELLED"]] }] }, 1, 0],
                  },
                },
              },
            },
          ])
        : [],
      allowed.samples
        ? db.$aggregateRaw<{ _id: string; n: number }>("Sample", [
            { $match: { status: { $in: ["EXPECTED", "RECEIVED"] } } },
            {
              $lookup: {
                from: "Booking",
                localField: "bookingId",
                foreignField: "_id",
                as: "booking",
              },
            },
            { $unwind: "$booking" },
            { $match: { "booking.serviceZoneId": { $in: visibleZoneIds } } },
            { $group: { _id: "$booking.serviceZoneId", n: { $sum: 1 } } },
          ])
        : [],
      allowed.laboratory
        ? db.$aggregateRaw<{ _id: string; n: number }>("LabTest", [
            { $match: { status: { $nin: ["COMPLETED", "CANCELLED"] } } },
            {
              $lookup: {
                from: "BookingItem",
                localField: "bookingItemId",
                foreignField: "_id",
                as: "bookingItem",
              },
            },
            { $unwind: "$bookingItem" },
            {
              $lookup: {
                from: "Booking",
                localField: "bookingItem.bookingId",
                foreignField: "_id",
                as: "booking",
              },
            },
            { $unwind: "$booking" },
            { $match: { "booking.serviceZoneId": { $in: visibleZoneIds } } },
            { $group: { _id: "$booking.serviceZoneId", n: { $sum: 1 } } },
          ])
        : [],
    ]);
    const bcMap = new Map(activeBookingRows.map((r) => [r._id, r.n]));
    const shMap = new Map(shipmentZoneRows.map((r) => [r._id, { pickups: r.pickups, n: r.n }]));
    const scMap = new Map(sampleZoneRows.map((r) => [r._id, r.n]));
    const lcMap = new Map(labZoneRows.map((r) => [r._id, r.n]));
    const merged: ZoneRow[] = visibleZones.map((z) => ({
      id: z.id,
      name: z.name,
      activeBookings: bcMap.get(z.id) ?? 0,
      pickups: shMap.get(z.id)?.pickups ?? 0,
      shipments: shMap.get(z.id)?.n ?? 0,
      awaitingIntake: scMap.get(z.id) ?? 0,
      labWorkload: lcMap.get(z.id) ?? 0,
    }));
    merged.sort(
      (a, b) =>
        b.activeBookings + b.shipments + b.awaitingIntake + b.labWorkload -
          (a.activeBookings + a.shipments + a.awaitingIntake + a.labWorkload) ||
        a.name.localeCompare(b.name),
    );
    return merged.slice(0, 6);
  };

  const [
    customerCount,
    bookingGroups,
    sampleGroups,
    labGroups,
    reportGroups,
    paymentGroups,
    shipmentGroups,
    flowGroups,
    bookingDays,
    categories,
    recentSamples,
    zones,
    awaitingLogistics,
    sampleTasks,
    labTasks,
    reportTasks,
    shipmentTasks,
    bookingActivity,
    shipmentActivity,
    sampleActivity,
    labActivity,
    reportActivity,
    paymentActivity,
  ] = await Promise.all([
    allowed.bookings
      ? db.user.count({
          where: { accountType: "CUSTOMER", isStaff: false, bookings: { some: bookingScope } },
        })
      : 0,
    allowed.bookings
      ? db.booking.groupBy({ by: ["status"], where: bookingScope, _count: { _all: true } })
      : [],
    allowed.samples
      ? db.sample.groupBy({ by: ["status"], where: sampleScope, _count: { _all: true } })
      : [],
    allowed.laboratory
      ? db.labTest.groupBy({ by: ["status"], where: labScope, _count: { _all: true } })
      : [],
    allowed.reports
      ? db.reportVersion.groupBy({
          by: ["status"],
          where: { report: { is: reportScope } },
          _count: { _all: true },
        })
      : [],
    allowed.payments
      ? db.payment.groupBy({
          by: ["status"],
          where: { booking: { is: bookingScope } },
          _count: { _all: true },
        })
      : [],
    allowed.logistics
      ? db.shipment.groupBy({ by: ["status"], where: shipmentScope, _count: { _all: true } })
      : [],
    allowed.logistics
      ? db.shipment.groupBy({ by: ["flow"], where: shipmentScope, _count: { _all: true } })
      : [],
    allowed.bookings
      ? db.$aggregateRaw<{ day: string; value: number }>("Booking", [
          {
            $match: {
              createdAt: { $gte: from, $lte: generatedAt },
              ...(access.globalZoneAccess ? {} : { serviceZoneId: { $in: zoneIds } }),
            },
          },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
              value: { $sum: 1 },
            },
          },
          { $project: { _id: 0, day: "$_id", value: 1 } },
          { $sort: { day: 1 } },
        ])
      : [],
    allowed.bookings
      ? db.$aggregateRaw<Distribution>("BookingItem", [
          ...(scopedBookingIds ? [{ $match: { bookingId: { $in: scopedBookingIds } } }] : []),
          {
            $lookup: {
              from: "Test",
              localField: "testId",
              foreignField: "_id",
              as: "test",
            },
          },
          { $unwind: "$test" },
          {
            $lookup: {
              from: "TestCategory",
              localField: "test.categoryId",
              foreignField: "_id",
              as: "category",
            },
          },
          { $unwind: "$category" },
          {
            $group: {
              _id: { id: "$category._id", name: "$category.name" },
              value: { $sum: 1 },
            },
          },
          { $project: { _id: 0, key: "$_id.id", label: "$_id.name", value: 1 } },
          { $sort: { value: -1, label: 1 } },
        ])
      : [],
    allowed.samples
      ? db.sample.findMany({
          where: sampleScope,
          take: 5,
          orderBy: recentOrder,
          select: {
            id: true,
            accessionNumber: true,
            sampleIdentifier: true,
            status: true,
            booking: { select: bookingReference },
            bookingItem: { select: { testNameSnapshot: true } },
          },
        })
      : [],
    zoneRowsQuery(),
    allowed.bookings
      ? db.booking.count({
          where: { ...bookingScope, status: "CONFIRMED", shipment: { is: null } },
        })
      : 0,
    allowed.samples
      ? db.sample.findMany({
          where: { ...sampleScope, status: { in: ["EXPECTED", "RECEIVED"] } },
          take: 7,
          orderBy: oldestOrder,
          select: {
            id: true,
            sampleIdentifier: true,
            status: true,
            createdAt: true,
            booking: { select: bookingReference },
          },
        })
      : [],
    allowed.laboratory
      ? db.labTest.findMany({
          where: { ...labScope, status: { notIn: ["COMPLETED", "CANCELLED"] } },
          take: 7,
          orderBy: oldestOrder,
          select: {
            id: true,
            status: true,
            createdAt: true,
            bookingItem: {
              select: { testNameSnapshot: true, booking: { select: bookingReference } },
            },
          },
        })
      : [],
    allowed.reports
      ? db.report.findMany({
          where: { ...reportScope, status: { in: ["DRAFT", "AWAITING_VERIFICATION", "VERIFIED"] } },
          take: 7,
          orderBy: oldestOrder,
          select: {
            id: true,
            reportNumber: true,
            status: true,
            createdAt: true,
            booking: { select: bookingReference },
          },
        })
      : [],
    allowed.logistics
      ? db.shipment.findMany({
          where: {
            ...shipmentScope,
            status: { in: ["PICKUP_REQUESTED", "DELIVERED", "EXCEPTION"] },
          },
          take: 7,
          orderBy: oldestOrder,
          select: {
            id: true,
            status: true,
            createdAt: true,
            booking: { select: bookingReference },
          },
        })
      : [],
    allowed.bookings
      ? db.booking.findMany({
          where: bookingScope,
          take: 5,
          orderBy: recentOrder,
          select: { id: true, bookingNumber: true, createdAt: true },
        })
      : [],
    allowed.logistics
      ? db.shipmentEvent.findMany({
          where: { shipment: { is: shipmentScope } },
          take: 5,
          orderBy: recentOrder,
          select: {
            id: true,
            shipmentId: true,
            toStatus: true,
            createdAt: true,
            shipment: { select: { booking: { select: { bookingNumber: true } } } },
          },
        })
      : [],
    allowed.samples
      ? db.sampleEvent.findMany({
          where: { sample: { is: sampleScope } },
          take: 5,
          orderBy: recentOrder,
          select: {
            id: true,
            sampleId: true,
            toStatus: true,
            createdAt: true,
            sample: { select: { sampleIdentifier: true } },
          },
        })
      : [],
    allowed.laboratory
      ? db.labTestEvent.findMany({
          where: { labTest: { is: labScope } },
          take: 5,
          orderBy: recentOrder,
          select: {
            id: true,
            labTestId: true,
            toStatus: true,
            createdAt: true,
            labTest: { select: { sample: { select: { sampleIdentifier: true } } } },
          },
        })
      : [],
    allowed.reports
      ? db.reportEvent.findMany({
          where: { report: { is: reportScope } },
          take: 5,
          orderBy: recentOrder,
          select: {
            id: true,
            reportId: true,
            toStatus: true,
            createdAt: true,
            report: { select: { reportNumber: true } },
          },
        })
      : [],
    allowed.payments
      ? db.payment.findMany({
          where: { booking: { is: bookingScope }, status: "PAID", verifiedAt: { not: null } },
          take: 5,
          orderBy: [{ verifiedAt: "desc" }, { id: "desc" }],
          select: { id: true, verifiedAt: true, booking: { select: { bookingNumber: true } } },
        })
      : [],
  ]);

  const bookings = distribution(bookingGroups),
    samples = distribution(sampleGroups),
    laboratory = distribution(labGroups),
    reports = distribution(reportGroups),
    payments = distribution(paymentGroups),
    shipments = distribution(shipmentGroups);
  const metrics: Metric[] = [];
  if (allowed.bookings)
    metrics.push(
      {
        label: "Total Customers",
        value: customerCount,
        href: "/admin/customers",
        icon: "customers",
        note: "Customers with visible bookings",
      },
      {
        label: "Bookings Received",
        value: total(bookings),
        href: "/admin/bookings",
        icon: "bookings",
        note: "All time · Your scope",
      },
    );
  if (allowed.samples)
    metrics.push({
      label: "Samples Generated",
      value: total(samples),
      href: "/admin/samples",
      icon: "samples",
      note: "All time · Your scope",
    });
  if (!allowed.bookings && allowed.laboratory)
    metrics.push({
      label: "Laboratory Tests",
      value: total(laboratory),
      href: "/admin/laboratory",
      icon: "laboratory",
      note: "All time · Your scope",
    });
  if (allowed.reports)
    metrics.push({
      label: "Reports Generated",
      value: total(reports),
      href: "/admin/reports",
      icon: "reports",
      note: "All generated report versions",
    });
  if (!allowed.bookings && allowed.samples)
    metrics.push({
      label: "Pending Verification",
      value: count(samples, "RECEIVED"),
      href: "/admin/lab-intake",
      icon: "intake",
      note: "Received samples to review",
    });

  const priority = (createdAt: Date, critical = false): DashboardTask["priority"] =>
    critical || generatedAt.getTime() - createdAt.getTime() > 7 * DAY
      ? "HIGH"
      : generatedAt.getTime() - createdAt.getTime() > 2 * DAY
        ? "MEDIUM"
        : "LOW";
  const tasks: DashboardTask[] = [
    ...sampleTasks.map((row) => ({
      id: row.id,
      title: row.status === "EXPECTED" ? "Receive sample" : "Verify sample",
      reference:
        row.booking?.customer?.customerProfile?.fullName ??
        row.booking?.customer?.name ??
        row.sampleIdentifier,
      bookingNumber: row.booking?.bookingNumber ?? row.sampleIdentifier,
      createdAt: row.createdAt,
      priority: priority(row.createdAt),
      href: `/admin/lab-intake/${row.id}`,
    })),
    ...labTasks.map((row) => ({
      id: row.id,
      title:
        (
          {
            QUEUED: "Start laboratory work",
            IN_PROGRESS: "Enter test results",
            RESULTS_ENTERED: "Submit results for review",
            SUBMITTED_FOR_REVIEW: "Review test results",
          } as Record<string, string>
        )[row.status] ?? label(row.status),
      reference: row.bookingItem?.testNameSnapshot ?? "Lab test",
      bookingNumber: row.bookingItem?.booking?.bookingNumber ?? "—",
      createdAt: row.createdAt,
      priority: priority(row.createdAt),
      href: `/admin/laboratory/${row.id}`,
    })),
    ...reportTasks.map((row) => ({
      id: row.id,
      title:
        row.status === "VERIFIED"
          ? "Publish report"
          : row.status === "DRAFT"
            ? "Generate report"
            : "Verify report",
      reference: row.reportNumber,
      bookingNumber: row.booking?.bookingNumber ?? row.reportNumber,
      createdAt: row.createdAt,
      priority: priority(row.createdAt),
      href: `/admin/reports/${row.id}`,
    })),
    ...shipmentTasks.map((row) => ({
      id: row.id,
      title:
        row.status === "EXCEPTION"
          ? "Review shipment exception"
          : row.status === "DELIVERED"
            ? "Confirm shipment receipt"
            : "Schedule pickup",
      reference:
        row.booking?.customer?.customerProfile?.fullName ??
        row.booking?.customer?.name ??
        "Customer",
      bookingNumber: row.booking?.bookingNumber ?? "—",
      createdAt: row.createdAt,
      priority: priority(row.createdAt, row.status === "EXCEPTION"),
      href: `/admin/shipments/${row.id}`,
    })),
  ];
  const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  tasks.sort(
    (a, b) =>
      rank[a.priority] - rank[b.priority] ||
      a.createdAt.getTime() - b.createdAt.getTime() ||
      a.id.localeCompare(b.id),
  );
  const activity: Activity[] = [
    ...bookingActivity.map((row): Activity => ({
      id: row.id,
      title: "New booking received",
      reference: row.bookingNumber,
      at: row.createdAt,
      href: `/admin/bookings/${row.id}`,
      icon: "bookings",
    })),
    ...shipmentActivity.map((row): Activity => ({
      id: row.id,
      title: `Shipment ${label(row.toStatus).toLowerCase()}`,
      reference: row.shipment?.booking?.bookingNumber ?? "—",
      at: row.createdAt,
      href: `/admin/shipments/${row.shipmentId}`,
      icon: "shipments",
    })),
    ...sampleActivity.map((row): Activity => ({
      id: row.id,
      title: `Sample ${label(row.toStatus).toLowerCase()}`,
      reference: row.sample?.sampleIdentifier ?? "—",
      at: row.createdAt,
      href: `/admin/lab-intake/${row.sampleId}`,
      icon: "samples",
    })),
    ...labActivity.map((row): Activity => ({
      id: row.id,
      title: `Lab test ${label(row.toStatus).toLowerCase()}`,
      reference: row.labTest?.sample?.sampleIdentifier ?? "—",
      at: row.createdAt,
      href: `/admin/laboratory/${row.labTestId}`,
      icon: "laboratory",
    })),
    ...reportActivity.map((row): Activity => ({
      id: row.id,
      title: `Report ${label(row.toStatus).toLowerCase()}`,
      reference: row.report?.reportNumber ?? "—",
      at: row.createdAt,
      href: `/admin/reports/${row.reportId}`,
      icon: "reports",
    })),
    ...paymentActivity.map((row): Activity => ({
      id: row.id,
      title: "Payment received",
      reference: row.booking?.bookingNumber ?? "—",
      at: row.verifiedAt!,
      href: `/admin/payments/${row.id}`,
      icon: "payments",
    })),
  ];
  activity.sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id));
  const daily = new Map(bookingDays.map((row) => [row.day, row.value]));
  const bookingSeries = Array.from({ length: days }, (_, i) => {
    const date = new Date(from.getTime() + i * DAY).toISOString().slice(0, 10);
    return { date, value: daily.get(date) ?? 0 };
  });
  const queues = [
    ...(allowed.bookings
      ? [
          {
            label: "Pending payment",
            value: count(bookings, "AWAITING_PAYMENT"),
            href: "/admin/bookings?status=AWAITING_PAYMENT",
          },
          {
            label: "Confirmed pending logistics",
            value: awaitingLogistics,
            href: "/admin/bookings?status=CONFIRMED",
          },
        ]
      : []),
    ...(allowed.logistics
      ? [
          {
            label: "Pickup requests",
            value: count(shipments, "PICKUP_REQUESTED"),
            href: "/admin/pickup-requests?status=PICKUP_REQUESTED",
          },
          {
            label: "Pending dispatch",
            value: ["PICKUP_REQUESTED", "PICKUP_SCHEDULED", "PICKED_UP"].reduce(
              (sum, key) => sum + count(shipments, key),
              0,
            ),
            href: "/admin/shipments?queue=AWAITING_DISPATCH",
          },
          {
            label: "In transit",
            value: count(shipments, "IN_TRANSIT"),
            href: "/admin/shipments?status=IN_TRANSIT",
          },
          {
            label: "Delivered, pending receipt",
            value: count(shipments, "DELIVERED"),
            href: "/admin/shipments?status=DELIVERED",
          },
          {
            label: "Shipment exceptions",
            value: count(shipments, "EXCEPTION"),
            href: "/admin/shipments?status=EXCEPTION",
          },
        ]
      : []),
    ...(allowed.samples
      ? [
          {
            label: "Samples pending receipt",
            value: count(samples, "EXPECTED"),
            href: "/admin/samples?status=EXPECTED",
          },
          {
            label: "Samples pending verification",
            value: count(samples, "RECEIVED"),
            href: "/admin/lab-intake?queue=AWAITING_VERIFICATION",
          },
          {
            label: "Rejected samples",
            value: count(samples, "REJECTED"),
            href: "/admin/samples?status=REJECTED",
          },
        ]
      : []),
    ...(allowed.laboratory
      ? [
          {
            label: "Accepted pending lab work",
            value: count(laboratory, "QUEUED"),
            href: "/admin/laboratory?status=QUEUED",
          },
        ]
      : []),
  ];
  return {
    allowed,
    generatedAt,
    days,
    scope: access.globalZoneAccess ? "All zones" : "Assigned active zones",
    metrics,
    bookingSeries,
    categories,
    samples,
    laboratory,
    reports,
    payments,
    shipments,
    logisticsModes: flowGroups.map((row) => ({
      key: row.flow,
      label: row.flow === "CUSTOMER_COURIER" ? "Customer courier" : "Bostaurus pickup",
      value: row._count._all,
    })),
    recentSamples,
    zones,
    activity: activity.slice(0, 5),
    tasks: tasks.slice(0, 7),
    queues,
  };
}
