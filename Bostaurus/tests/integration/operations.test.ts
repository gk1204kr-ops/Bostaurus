import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/server/db/types";
import { listStaffSamples, listStaffShipments } from "@/server/modules/logistics/service";
import { getAdminDashboard } from "@/server/modules/dashboard/service";
import {
  getOperationalBooking,
  getOperationalCustomer,
  getOperationsDashboard,
  listOperationalBookings,
  listOperationalCustomers,
} from "@/server/modules/operations/service";

const nonce = randomBytes(5).toString("hex").toUpperCase();
const created = {
  zones: [] as string[],
  users: [] as string[],
  addresses: [] as string[],
  bookings: [] as string[],
  items: [] as string[],
  shipments: [] as string[],
  samples: [] as string[],
};
let db: PrismaClient;
let superId = "";
let adminId = "";
let labId = "";
let zoneA = "";
let zoneB = "";
let customerA = "";
let customerB = "";
let awaitingBooking = "";
let deliveredBooking = "";
let outsideBooking = "";
let deliveredShipment = "";
let expectedSample = "";
let receivedSample = "";
let categoryId = "";
let sampleTypeId = "";
let testId = "";
let versionId = "";

const definition = {
  schemaVersion: 1,
  category: { code: `P9CAT${nonce}`, name: "Phase 9 category" },
  description: null,
  sampleType: { code: `P9SOIL${nonce}`, name: "Phase 9 soil" },
  sampleQuantity: "25.000",
  sampleQuantityUnit: "g",
  sampleInstructions: null,
  customerInstructions: null,
  turnaroundHours: 48,
  methodReference: null,
  parameters: [],
};

async function customer(zoneId: string, postalCode: string, label: string) {
  const user = await db.user.create({
    data: {
      phone: `+917${String(randomBytes(4).readUInt32BE(0)).padStart(9, "0").slice(0, 9)}`,
      name: `Phase 9 ${label} ${nonce}`,
      accountType: "CUSTOMER",
      isStaff: false,
      customerProfile: {
        create: {
          fullName: `Phase 9 ${label} ${nonce}`,
          email: `${label.toLowerCase()}-${nonce}@example.test`,
        },
      },
    },
  });
  created.users.push(user.id);
  const address = await db.address.create({
    data: {
      userId: user.id,
      recipientName: user.name,
      addressLine1: "Operations test road",
      city: "Pune",
      state: "Maharashtra",
      postalCode,
      isDefault: true,
    },
  });
  created.addresses.push(address.id);
  return { user, address, zoneId, postalCode };
}

async function booking(
  owner: Awaited<ReturnType<typeof customer>>,
  _suffix: string,
  status: "AWAITING_PAYMENT" | "CONFIRMED",
  itemCount = 0,
) {
  const row = await db.booking.create({
    data: {
      bookingNumber: `BST-${String(randomBytes(4).readUInt32BE(0) % 100000000).padStart(8, "0")}`,
      customerUserId: owner.user.id,
      serviceZoneId: owner.zoneId,
      sourceAddressId: owner.address.id,
      addressSnapshot: {
        schemaVersion: 1,
        label: null,
        recipientName: owner.user.name,
        phone: owner.user.phone,
        addressLine1: "Operations test road",
        addressLine2: null,
        city: "Pune",
        state: "Maharashtra",
        postalCode: owner.postalCode,
        country: "IN",
        landmark: null,
      },
      status,
      subtotal: "125.00",
      discountAmount: "0.00",
      total: "125.00",
      currency: "INR",
      idempotencyKey: randomUUID(),
      requestFingerprint: randomUUID(),
      confirmedAt: status === "CONFIRMED" ? new Date() : null,
    },
  });
  created.bookings.push(row.id);
  await db.auditLog.create({
    data: {
      actorUserId: owner.user.id,
      action: "BOOKING_CREATED",
      resourceType: "Booking",
      resourceId: row.id,
      zoneId: owner.zoneId,
      requestId: randomUUID(),
    },
  });
  const items = [];
  for (let index = 0; index < itemCount; index++) {
    const item = await db.bookingItem.create({
      data: {
        bookingId: row.id,
        testId,
        testVersionId: versionId,
        testCodeSnapshot: `P9TEST${index}`,
        testNameSnapshot: `Phase 9 test ${index}`,
        definitionSnapshot: definition,
        unitPrice: "62.50",
        currency: "INR",
        displayOrder: index,
      },
    });
    items.push(item);
    created.items.push(item.id);
  }
  return { row, items };
}

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error("Explicit TEST_DATABASE_URL is required");
  db = createMongoDbClient();
  const [superUser, admin, lab] = await Promise.all([
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "SUPER_ADMIN" } } } },
    }),
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "ADMIN" } } } },
    }),
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "LAB_ASSISTANT" } } } },
    }),
  ]);
  superId = superUser.id;
  adminId = admin.id;
  labId = lab.id;
  const zones = await Promise.all([
    db.zone.create({ data: { code: `P9A${nonce}`, name: `Phase 9 A ${nonce}` } }),
    db.zone.create({ data: { code: `P9B${nonce}`, name: `Phase 9 B ${nonce}` } }),
  ]);
  zoneA = zones[0].id;
  zoneB = zones[1].id;
  created.zones.push(zoneA, zoneB);
  const postals = [
    String(100000 + (randomBytes(4).readUInt32BE(0) % 300000)),
    String(500000 + (randomBytes(4).readUInt32BE(0) % 300000)),
  ];
  await db.zoneServiceArea.createMany({
    data: [
      { zoneId: zoneA, postalCode: postals[0], bostaurusPickupAvailable: true },
      { zoneId: zoneB, postalCode: postals[1], bostaurusPickupAvailable: true },
    ],
  });
  await db.userZone.createMany({
    data: [
      { userId: adminId, zoneId: zoneA },
      { userId: labId, zoneId: zoneA },
    ],
    skipDuplicates: true,
  });
  const category = await db.testCategory.create({
    data: { code: `P9CAT${nonce}`, name: "Phase 9 category" },
  });
  categoryId = category.id;
  const type = await db.sampleType.create({
    data: { code: `P9SOIL${nonce}`, name: "Phase 9 soil", defaultUnit: "g" },
  });
  sampleTypeId = type.id;
  const test = await db.test.create({
    data: { code: `P9TEST${nonce}`, name: "Phase 9 test", categoryId },
  });
  testId = test.id;
  const version = await db.testVersion.create({
    data: { testId, versionNumber: 1, sampleTypeId, status: "PUBLISHED", publishedAt: new Date() },
  });
  versionId = version.id;
  const ownerA = await customer(zoneA, postals[0], "Customer A");
  const ownerB = await customer(zoneB, postals[1], "Customer B");
  customerA = ownerA.user.id;
  customerB = ownerB.user.id;
  const awaiting = await booking(ownerA, "PAY", "AWAITING_PAYMENT");
  awaitingBooking = awaiting.row.id;
  const failedPayment = await db.payment.create({
    data: {
      bookingId: awaitingBooking,
      customerUserId: customerA,
      provider: "TEST",
      amount: "125.00",
      currency: "INR",
      status: "FAILED",
      idempotencyKey: randomUUID(),
      failureCode: "PROVIDER_FAILED",
      failureReason: "Provider declined the test payment.",
    },
  });
  await db.auditLog.create({
    data: {
      actorUserId: customerA,
      action: "PAYMENT_FAILED",
      resourceType: "Payment",
      resourceId: failedPayment.id,
      zoneId: zoneA,
      requestId: randomUUID(),
    },
  });
  const delivered = await booking(ownerA, "DELIVERED", "CONFIRMED", 2);
  deliveredBooking = delivered.row.id;
  const shipment = await db.shipment.create({
    data: {
      bookingId: deliveredBooking,
      flow: "CUSTOMER_COURIER",
      status: "DELIVERED",
      courierProvider: "Phase 9 Courier",
      trackingNumber: `P9TRACK${nonce}`,
      dispatchedAt: new Date(Date.now() - 3600000),
      deliveredAt: new Date(),
      events: {
        create: [
          { actorUserId: customerA, eventType: "SHIPMENT_CREATED", toStatus: "IN_TRANSIT" },
          {
            actorUserId: customerA,
            eventType: "DELIVERED",
            fromStatus: "IN_TRANSIT",
            toStatus: "DELIVERED",
          },
        ],
      },
    },
  });
  deliveredShipment = shipment.id;
  created.shipments.push(shipment.id);
  const samples = await Promise.all([
    db.sample.create({
      data: {
        bookingId: deliveredBooking,
        bookingItemId: delivered.items[0].id,
        sampleIdentifier: `P9-S-${nonce}-EXPECTED`,
        sampleTypeCode: definition.sampleType.code,
        sampleTypeName: definition.sampleType.name,
        status: "EXPECTED",
        events: {
          create: { actorUserId: customerA, eventType: "SAMPLE_EXPECTED", toStatus: "EXPECTED" },
        },
      },
    }),
    db.sample.create({
      data: {
        bookingId: deliveredBooking,
        bookingItemId: delivered.items[1].id,
        sampleIdentifier: `P9-S-${nonce}-RECEIVED`,
        sampleTypeCode: definition.sampleType.code,
        sampleTypeName: definition.sampleType.name,
        status: "RECEIVED",
        receivedAt: new Date(),
        condition: "ACCEPTABLE",
        events: {
          create: {
            actorUserId: labId,
            eventType: "SAMPLE_RECEIVED",
            fromStatus: "EXPECTED",
            toStatus: "RECEIVED",
          },
        },
      },
    }),
  ]);
  expectedSample = samples[0].id;
  receivedSample = samples[1].id;
  created.samples.push(expectedSample, receivedSample);
  const outside = await booking(ownerB, "OUTSIDE", "CONFIRMED", 1);
  outsideBooking = outside.row.id;
});

afterAll(async () => {
  if (!db) return;
  await db.auditLog.deleteMany({
    where: {
      OR: [
        { resourceId: { in: [...created.bookings, ...created.shipments, ...created.samples] } },
        { actorUserId: { in: created.users } },
      ],
    },
  });
  await db.sampleEvent.deleteMany({ where: { sampleId: { in: created.samples } } });
  await db.sample.deleteMany({ where: { id: { in: created.samples } } });
  await db.shipmentEvent.deleteMany({ where: { shipmentId: { in: created.shipments } } });
  await db.shipment.deleteMany({ where: { id: { in: created.shipments } } });
  await db.payment.deleteMany({ where: { bookingId: { in: created.bookings } } });
  await db.bookingItem.deleteMany({ where: { id: { in: created.items } } });
  await db.booking.deleteMany({ where: { id: { in: created.bookings } } });
  await db.address.deleteMany({ where: { id: { in: created.addresses } } });
  await db.user.deleteMany({ where: { id: { in: created.users } } });
  await db.userZone.deleteMany({
    where: { zoneId: { in: created.zones }, userId: { in: [adminId, labId] } },
  });
  await db.zoneServiceArea.deleteMany({ where: { zoneId: { in: created.zones } } });
  await db.zone.deleteMany({ where: { id: { in: created.zones } } });
  if (versionId) await db.testVersion.delete({ where: { id: versionId } });
  if (testId) await db.test.delete({ where: { id: testId } });
  if (sampleTypeId) await db.sampleType.delete({ where: { id: sampleTypeId } });
  if (categoryId) await db.testCategory.delete({ where: { id: categoryId } });
  await db.$disconnect();
});

describe("Phase 9 operational workspace", () => {
  it("applies global and assigned-zone scope to booking lists and direct IDs", async () => {
    const query = { page: 1, pageSize: 20, search: nonce };
    const global = await listOperationalBookings(db, superId, query);
    expect(global.items.map((item) => item.id)).toEqual(
      expect.arrayContaining([awaitingBooking, deliveredBooking, outsideBooking]),
    );
    const scoped = await listOperationalBookings(db, adminId, query);
    expect(scoped.items.map((item) => item.id)).toEqual(
      expect.arrayContaining([awaitingBooking, deliveredBooking]),
    );
    expect(scoped.items.map((item) => item.id)).not.toContain(outsideBooking);
    await expect(getOperationalBooking(db, adminId, outsideBooking)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(listOperationalBookings(db, labId, query)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("filters and paginates bookings while deriving exceptions", async () => {
    const failed = await listOperationalBookings(db, adminId, {
      page: 1,
      pageSize: 1,
      search: nonce,
      paymentStatus: "FAILED",
    });
    expect(failed.pagination.total).toBe(1);
    expect(failed.items[0].id).toBe(awaitingBooking);
    expect(failed.items[0].exceptions.map((item) => item.code)).toContain("PAYMENT_FAILED");
    const delivered = await listOperationalBookings(db, adminId, {
      page: 1,
      pageSize: 10,
      search: nonce,
      shipmentStatus: "DELIVERED",
      sampleStatus: "EXPECTED",
    });
    expect(delivered.items).toHaveLength(1);
    expect(delivered.items[0].exceptions.map((item) => item.code)).toContain(
      "DELIVERED_NOT_RECEIVED",
    );
  });

  it("scopes customers through visible booking relationships and blocks broad lab access", async () => {
    const visible = await listOperationalCustomers(db, adminId, {
      page: 1,
      pageSize: 20,
      search: `Customer A ${nonce}`,
    });
    expect(visible.items).toHaveLength(1);
    expect(visible.items[0].id).toBe(customerA);
    const hidden = await listOperationalCustomers(db, adminId, {
      page: 1,
      pageSize: 20,
      search: `Customer B ${nonce}`,
    });
    expect(hidden.items).toHaveLength(0);
    await expect(getOperationalCustomer(db, adminId, customerB)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      listOperationalCustomers(db, labId, { page: 1, pageSize: 20 }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("serves scoped shipment and sample queues with server-side search", async () => {
    const shipments = await listStaffShipments(db, adminId, 1, 10, undefined, "DELIVERED", {
      search: nonce,
    });
    expect(shipments.items.map((item) => item.id)).toContain(deliveredShipment);
    const samples = await listStaffSamples(db, adminId, 1, 10, undefined, {
      search: nonce,
      queue: "EXPECTED",
    });
    expect(samples.items.map((item) => item.id)).toEqual([expectedSample]);
    const intake = await listStaffSamples(db, labId, 1, 10, undefined, {
      search: nonce,
      queue: "AWAITING_VERIFICATION",
    });
    expect(intake.items.map((item) => item.id)).toEqual([receivedSample]);
  });

  it("orders authoritative booking, shipment and sample events chronologically", async () => {
    const detail = await getOperationalBooking(db, adminId, deliveredBooking);
    expect(detail.timeline.map((event) => event.source)).toEqual(
      expect.arrayContaining(["BOOKING", "SHIPMENT", "SAMPLE"]),
    );
    expect(detail.timeline.map((event) => event.at.getTime())).toEqual(
      [...detail.timeline.map((event) => event.at.getTime())].sort((a, b) => a - b),
    );
  });

  it("limits Lab Assistant dashboard data to intake metrics", async () => {
    const dashboard = await getOperationsDashboard(db, labId);
    expect(dashboard.scope).toBe("ASSIGNED_ACTIVE_ZONES");
    expect(dashboard.metrics.map((metric) => metric.key)).toContain("samplesAwaitingVerification");
    expect(dashboard.metrics.map((metric) => metric.key)).not.toContain("awaitingPayment");
  });

  it("aggregates the redesigned dashboard without leaking other zones or commercial data", async () => {
    const scoped = await getAdminDashboard(db, adminId, 7);
    const global = await getAdminDashboard(db, superId, 30);
    const lab = await getAdminDashboard(db, labId, 90);
    expect(scoped.categories.find((row) => row.key === categoryId)?.value).toBe(2);
    expect(global.categories.find((row) => row.key === categoryId)?.value).toBe(3);
    expect(scoped.zones.map((row) => row.id)).toContain(zoneA);
    expect(scoped.zones.map((row) => row.id)).not.toContain(zoneB);
    expect(scoped.bookingSeries).toHaveLength(7);
    expect(global.bookingSeries).toHaveLength(30);
    expect(scoped.activity.every((row) => !row.href.endsWith(outsideBooking))).toBe(true);
    expect(scoped.activity.length).toBeLessThanOrEqual(5);
    expect(scoped.recentSamples.length).toBeLessThanOrEqual(5);
    expect(scoped.tasks.length).toBeLessThanOrEqual(7);
    expect(lab.allowed).toMatchObject({
      bookings: false,
      payments: false,
      logistics: false,
      samples: true,
      laboratory: true,
      reports: true,
    });
    expect(lab.categories).toEqual([]);
    expect(lab.payments).toEqual([]);
    expect(lab.shipments).toEqual([]);
    expect(lab.metrics.map((row) => row.label)).not.toContain("Total Customers");
    expect(
      lab.activity.every((row) => !["bookings", "shipments", "payments"].includes(row.icon)),
    ).toBe(true);
    expect(
      lab.zones.every(
        (row) => row.activeBookings === 0 && row.shipments === 0 && row.pickups === 0,
      ),
    ).toBe(true);
    expect(JSON.stringify(scoped.activity)).not.toContain("Provider declined");
  });

  it("returns empty aggregates for a staff member without active zone assignments", async () => {
    const role = await db.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
    const staff = await db.user.create({
      data: {
        name: `Dashboard scope ${nonce}`,
        email: `dashboard-${nonce.toLowerCase()}@example.test`,
        isStaff: true,
        accountType: "STAFF",
        roles: { create: { roleId: role.id } },
      },
    });
    created.users.push(staff.id);
    const dashboard = await getAdminDashboard(db, staff.id);
    expect(dashboard.metrics.every((metric) => metric.value === 0)).toBe(true);
    expect(dashboard.bookingSeries.every((point) => point.value === 0)).toBe(true);
    expect(dashboard.zones).toEqual([]);
    expect(dashboard.tasks).toEqual([]);
    expect(dashboard.activity).toEqual([]);
    expect(dashboard.categories).toEqual([]);
    await expect(getAdminDashboard(db, customerA)).rejects.toMatchObject({
      code: "AUTHENTICATION_REQUIRED",
    });
  });
});
