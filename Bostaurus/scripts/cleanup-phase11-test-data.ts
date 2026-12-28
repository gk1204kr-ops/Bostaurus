import "dotenv/config";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "../src/server/db/types";

if (!process.env.TEST_DATABASE_URL) throw new Error("Explicit TEST_DATABASE_URL is required");

const db = createMongoDbClient();

try {
  const zones = await db.zone.findMany({
    where: { OR: [{ code: { startsWith: "P11A" } }, { code: { startsWith: "P11B" } }] },
    select: { id: true },
  });
  const zoneIds = zones.map((row) => row.id);
  const bookings = await db.booking.findMany({
    where: { serviceZoneId: { in: zoneIds } },
    select: { id: true, customerUserId: true },
  });
  const bookingIds = bookings.map((row) => row.id);
  const customerIds = [...new Set(bookings.map((row) => row.customerUserId))];
  const samples = await db.sample.findMany({
    where: { bookingId: { in: bookingIds } },
    select: { id: true },
  });
  const sampleIds = samples.map((row) => row.id);
  const reports = await db.report.findMany({
    where: { sampleId: { in: sampleIds } },
    select: { id: true },
  });
  const reportIds = reports.map((row) => row.id);
  const labTests = await db.labTest.findMany({
    where: { sampleId: { in: sampleIds } },
    select: { id: true },
  });
  const labTestIds = labTests.map((row) => row.id);
  const items = await db.bookingItem.findMany({
    where: { bookingId: { in: bookingIds } },
    select: { id: true },
  });
  const itemIds = items.map((row) => row.id);
  const shipments = await db.shipment.findMany({
    where: { bookingId: { in: bookingIds } },
    select: { id: true },
  });
  const shipmentIds = shipments.map((row) => row.id);
  const payments = await db.payment.findMany({
    where: { bookingId: { in: bookingIds } },
    select: { id: true },
  });
  const paymentIds = payments.map((row) => row.id);

  await db.report.updateMany({
    where: { id: { in: reportIds } },
    data: { status: "DRAFT", currentVersionId: null, currentPublishedVersionId: null },
  });
  await db.reportEvent.deleteMany({ where: { reportId: { in: reportIds } } });
  await db.reportVersion.deleteMany({ where: { reportId: { in: reportIds } } });
  await db.report.deleteMany({ where: { id: { in: reportIds } } });
  await db.labResultParameter.deleteMany({
    where: { labResult: { is: { labTestId: { in: labTestIds } } } },
  });
  await db.labResult.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTestEvent.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTestParameter.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTestSampleContext.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTest.deleteMany({ where: { id: { in: labTestIds } } });
  await db.sampleEvent.deleteMany({ where: { sampleId: { in: sampleIds } } });
  await db.sample.deleteMany({ where: { id: { in: sampleIds } } });
  await db.shipmentEvent.deleteMany({ where: { shipmentId: { in: shipmentIds } } });
  await db.shipment.deleteMany({ where: { id: { in: shipmentIds } } });
  await db.paymentEvent.deleteMany({ where: { paymentId: { in: paymentIds } } });
  await db.payment.deleteMany({ where: { id: { in: paymentIds } } });
  await db.bookingItem.deleteMany({ where: { id: { in: itemIds } } });
  await db.auditLog.deleteMany({ where: { zoneId: { in: zoneIds } } });
  await db.booking.deleteMany({ where: { id: { in: bookingIds } } });

  const tests = await db.test.findMany({
    where: { code: { startsWith: "P11TEST" } },
    select: { id: true },
  });
  const testIds = tests.map((row) => row.id);
  const versions = await db.testVersion.findMany({
    where: { testId: { in: testIds } },
    select: { id: true },
  });
  const versionIds = versions.map((row) => row.id);
  await db.testParameter.deleteMany({ where: { testVersionId: { in: versionIds } } });
  await db.testVersion.deleteMany({ where: { id: { in: versionIds } } });
  await db.test.deleteMany({ where: { id: { in: testIds } } });
  await db.parameterDefinition.deleteMany({ where: { code: { startsWith: "P11PARAM" } } });
  await db.sampleType.deleteMany({ where: { code: { startsWith: "P11SOIL" } } });
  await db.testCategory.deleteMany({ where: { code: { startsWith: "P11CAT" } } });
  await db.userZone.deleteMany({ where: { zoneId: { in: zoneIds } } });
  await db.address.deleteMany({ where: { userId: { in: customerIds } } });
  await db.user.deleteMany({
    where: { id: { in: customerIds }, name: { startsWith: "Phase 11" } },
  });
  await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
  console.info(
    `Removed Phase 11 synthetic fixtures: ${reportIds.length} reports, ${sampleIds.length} samples, ${bookingIds.length} bookings.`,
  );
} finally {
  await db.$disconnect();
}
