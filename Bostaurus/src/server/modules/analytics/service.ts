import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { loadAccess } from "@/server/auth/access";
import { authorize } from "@/server/authorization/policy";
import type { AnalyticsQuery } from "./schemas";

function bounds(query: AnalyticsQuery) {
  const to = query.dateTo ? new Date(`${query.dateTo}T00:00:00.000Z`) : new Date();
  if (query.dateTo) to.setUTCDate(to.getUTCDate() + 1);
  const from = query.dateFrom
    ? new Date(`${query.dateFrom}T00:00:00.000Z`)
    : new Date(to.getTime() - 30 * 86_400_000);
  if (from >= to || to.getTime() - from.getTime() > 367 * 86_400_000)
    throw new AppError("VALIDATION_ERROR");
  return { from, to };
}

function average(value: unknown) {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number * 10) / 10 : null;
}

export async function getOperationalAnalytics(
  db: PrismaClient,
  staffId: string,
  query: AnalyticsQuery,
) {
  const actor = await loadAccess(db, staffId);
  authorize(actor, "ANALYTICS:VIEW");
  const access = actor!;
  const isLabOnly =
    access.roles.includes("LAB_ASSISTANT") &&
    !access.roles.some((role) => role === "SUPER_ADMIN" || role === "ADMIN");
  const permittedZoneIds = access.globalZoneAccess
    ? query.zoneId
      ? [query.zoneId]
      : undefined
    : access.zones.map((zone) => zone.id).filter((id) => !query.zoneId || id === query.zoneId);
  if (query.zoneId && (!permittedZoneIds || !permittedZoneIds.includes(query.zoneId)))
    throw new AppError("FORBIDDEN");
  const { from, to } = bounds(query);
  const bookingScope: Prisma.BookingWhereInput = {
    ...(permittedZoneIds ? { serviceZoneId: { in: permittedZoneIds } } : {}),
    createdAt: { gte: from, lt: to },
  };
  const nestedBookingScope: Prisma.BookingWhereInput = permittedZoneIds
    ? { serviceZoneId: { in: permittedZoneIds } }
    : {};
  const range = { gte: from, lt: to };

  // Pre-resolve scoped booking IDs once when zone-filtered so MongoDB pipelines stay fast and exact.
  const scopedBookingIds = permittedZoneIds
    ? (
        await db.booking.findMany({
          where: { serviceZoneId: { in: permittedZoneIds } },
          select: { id: true },
        })
      ).map((b) => b.id)
    : null;

  const [labGroups, labAverageRows, reportCount, reportAverageRows] = await Promise.all([
    db.labTest.groupBy({
      by: ["status"],
      where: { bookingItem: { is: { booking: { is: nestedBookingScope } } }, createdAt: range },
      _count: { _all: true },
    }),
    db.$aggregateRaw<{ averageHours: number | null }>("LabTest", [
      {
        $match: {
          completedAt: { $gte: from, $lt: to },
          startedAt: { $ne: null },
        },
      },
      {
        $lookup: {
          from: "BookingItem",
          localField: "bookingItemId",
          foreignField: "_id",
          as: "bookingItem",
        },
      },
      { $unwind: "$bookingItem" },
      ...(scopedBookingIds
        ? [{ $match: { "bookingItem.bookingId": { $in: scopedBookingIds } } }]
        : []),
      {
        $group: {
          _id: null,
          averageHours: {
            $avg: { $divide: [{ $subtract: ["$completedAt", "$startedAt"] }, 3600000] },
          },
        },
      },
    ]),
    db.reportVersion.count({
      where: {
        status: "PUBLISHED",
        publishedAt: range,
        report: { is: { booking: { is: nestedBookingScope } } },
      },
    }),
    db.$aggregateRaw<{ averageHours: number | null }>("ReportVersion", [
      {
        $match: {
          status: "PUBLISHED",
          publishedAt: { $gte: from, $lt: to },
        },
      },
      {
        $lookup: {
          from: "Report",
          localField: "reportId",
          foreignField: "_id",
          as: "report",
        },
      },
      { $unwind: "$report" },
      {
        $lookup: {
          from: "Booking",
          localField: "report.bookingId",
          foreignField: "_id",
          as: "booking",
        },
      },
      { $unwind: "$booking" },
      ...(permittedZoneIds
        ? [{ $match: { "booking.serviceZoneId": { $in: permittedZoneIds } } }]
        : []),
      {
        $group: {
          _id: null,
          averageHours: {
            $avg: { $divide: [{ $subtract: ["$publishedAt", "$booking.createdAt"] }, 3600000] },
          },
        },
      },
    ]),
  ]);

  const labByStatus = Object.fromEntries(labGroups.map((row) => [row.status, row._count._all]));
  const laboratory = {
    total: labGroups.reduce((sum, row) => sum + row._count._all, 0),
    completed: labByStatus.COMPLETED ?? 0,
    averageProcessingHours: average(labAverageRows[0]?.averageHours),
    reportsPublished: reportCount,
    averageReportTurnaroundHours: average(reportAverageRows[0]?.averageHours),
  };
  if (isLabOnly)
    return {
      scope: "LAB_ONLY" as const,
      from,
      to: new Date(to.getTime() - 1),
      zones: access.zones,
      commercial: null,
      samples: null,
      logistics: null,
      laboratory,
    };

  const [
    bookingAggregate,
    paidAggregate,
    paidCount,
    failedCount,
    sampleGroups,
    shipmentGroups,
    receiptAverageRows,
  ] = await Promise.all([
    db.booking.aggregate({ where: bookingScope, _count: { _all: true }, _sum: { total: true } }),
    db.payment.aggregate({
      where: { status: "PAID", verifiedAt: range, booking: { is: nestedBookingScope } },
      _sum: { amount: true },
    }),
    db.payment.count({
      where: { status: "PAID", verifiedAt: range, booking: { is: nestedBookingScope } },
    }),
    db.payment.count({
      where: { status: "FAILED", createdAt: range, booking: { is: nestedBookingScope } },
    }),
    db.sample.groupBy({
      by: ["status"],
      where: { createdAt: range, booking: { is: nestedBookingScope } },
      _count: { _all: true },
    }),
    db.shipment.groupBy({
      by: ["flow"],
      where: { createdAt: range, booking: { is: nestedBookingScope } },
      _count: { _all: true },
    }),
    db.$aggregateRaw<{ averageHours: number | null }>("Sample", [
      { $match: { receivedAt: { $gte: from, $lt: to } } },
      ...(scopedBookingIds ? [{ $match: { bookingId: { $in: scopedBookingIds } } }] : []),
      {
        $lookup: {
          from: "Shipment",
          localField: "bookingId",
          foreignField: "bookingId",
          as: "shipment",
        },
      },
      { $unwind: "$shipment" },
      { $match: { "shipment.dispatchedAt": { $ne: null } } },
      {
        $group: {
          _id: null,
          averageHours: {
            $avg: { $divide: [{ $subtract: ["$receivedAt", "$shipment.dispatchedAt"] }, 3600000] },
          },
        },
      },
    ]),
  ]);

  const sampleByStatus = Object.fromEntries(
    sampleGroups.map((row) => [row.status, row._count._all]),
  );
  const totalSamples = sampleGroups.reduce((sum, row) => sum + row._count._all, 0);
  const rejected = sampleByStatus.REJECTED ?? 0;
  const logistics = Object.fromEntries(shipmentGroups.map((row) => [row.flow, row._count._all]));
  return {
    scope: access.globalZoneAccess ? ("GLOBAL" as const) : ("ASSIGNED_ACTIVE_ZONES" as const),
    from,
    to: new Date(to.getTime() - 1),
    zones: access.zones,
    commercial: {
      bookings: bookingAggregate._count._all,
      bookingValue: bookingAggregate._sum.total?.toFixed(2) ?? "0.00",
      verifiedRevenue: paidAggregate._sum.amount?.toFixed(2) ?? "0.00",
      paymentsSucceeded: paidCount,
      paymentsFailed: failedCount,
    },
    samples: {
      total: totalSamples,
      received: sampleByStatus.RECEIVED ?? 0,
      accepted: sampleByStatus.ACCEPTED ?? 0,
      rejected,
      rejectionRate: totalSamples ? Math.round((rejected / totalSamples) * 1000) / 10 : 0,
      averageReceiptTurnaroundHours: average(receiptAverageRows[0]?.averageHours),
    },
    logistics: {
      customerCourier: logistics.CUSTOMER_COURIER ?? 0,
      bostaurusPickup: logistics.BOSTAURUS_PICKUP ?? 0,
    },
    laboratory,
  };
}
