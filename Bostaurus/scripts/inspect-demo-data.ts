import "dotenv/config";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";

const db = createMongoDbClient();

try {
  const counts = {
    users: await db.user.count(),
    roles: await db.role.count(),
    permissions: await db.permission.count(),
    zones: await db.zone.count(),
    serviceAreas: await db.zoneServiceArea.count(),
    addresses: await db.address.count(),
    categories: await db.testCategory.count(),
    sampleTypes: await db.sampleType.count(),
    parameters: await db.parameterDefinition.count(),
    tests: await db.test.count(),
    testVersions: await db.testVersion.count(),
    testPrices: await db.testPrice.count(),
    packages: await db.testPackage.count(),
    packageItems: await db.testPackageItem.count(),
    packagePrices: await db.testPackagePrice.count(),
    bookings: await db.booking.count(),
    bookingItems: await db.bookingItem.count(),
    payments: await db.payment.count(),
    paymentEvents: await db.paymentEvent.count(),
    shipments: await db.shipment.count(),
    shipmentEvents: await db.shipmentEvent.count(),
    samples: await db.sample.count(),
    sampleEvents: await db.sampleEvent.count(),
    labTests: await db.labTest.count(),
    labContexts: await db.labTestSampleContext.count(),
    labTestParameters: await db.labTestParameter.count(),
    labResults: await db.labResult.count(),
    labResultParameters: await db.labResultParameter.count(),
    labTestEvents: await db.labTestEvent.count(),
    reports: await db.report.count(),
    reportVersions: await db.reportVersion.count(),
    reportEvents: await db.reportEvent.count(),
    notifications: await db.notification.count(),
    notificationDeliveries: await db.notificationDelivery.count(),
    deviceRegistrations: await db.deviceRegistration.count(),
    auditLogs: await db.auditLog.count(),
  };
  const users = await db.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      accountType: true,
      isActive: true,
      roles: { select: { role: { select: { code: true } } } },
    },
    orderBy: [{ accountType: "asc" }, { email: "asc" }],
  });
  const roles = await db.role.findMany({
    select: {
      id: true,
      code: true,
      _count: { select: { users: true, permissions: true } },
    },
    orderBy: { code: "asc" },
  });
  console.info(JSON.stringify({ counts, roles, users }, null, 2));
} finally {
  await db.$disconnect();
}
