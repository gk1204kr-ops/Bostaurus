import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/server/db/types";
import {
  acceptSample,
  createOwnCourierShipment,
  getCustomerLogistics,
  getStaffSample,
  getStaffShipment,
  listStaffSamples,
  listStaffShipments,
  receiveSample,
  rejectSample,
  requestBostaurusPickup,
  updateStaffShipment,
} from "@/server/modules/logistics/service";

const nonce = randomBytes(6).toString("hex").toUpperCase();
const customerIds: string[] = [];
const zoneIds: string[] = [];
const areaIds: string[] = [];
const addressIds: string[] = [];
const bookingIds: string[] = [];
const bookingItemIds: string[] = [];
let db: PrismaClient;
let adminId = "";
let labId = "";
let zoneA = "";
let zoneB = "";
let ownBooking = "";
let pickupBooking = "";
let concurrentBooking = "";
let rejectionBooking = "";
let unpaidBooking = "";
let outsideBooking = "";
let categoryId = "";
let sampleTypeId = "";
let testId = "";
let versionId = "";

const definition = {
  schemaVersion: 1,
  category: { code: "P8CAT", name: "Phase 8 category" },
  description: null,
  sampleType: { code: "SOIL", name: "Soil" },
  sampleQuantity: "50.000",
  sampleQuantityUnit: "g",
  sampleInstructions: "Use a dry sterile container",
  customerInstructions: "Seal before courier collection",
  turnaroundHours: 48,
  methodReference: null,
  parameters: [],
};

async function createBooking(
  customerUserId: string,
  serviceZoneId: string,
  sourceAddressId: string,
  postalCode: string,
  status: "CONFIRMED" | "AWAITING_PAYMENT" = "CONFIRMED",
  itemCount = 1,
) {
  const booking = await db.booking.create({
    data: {
      bookingNumber: `BST-${String(randomBytes(4).readUInt32BE(0) % 100000000).padStart(8, "0")}`,
      customerUserId,
      serviceZoneId,
      sourceAddressId,
      addressSnapshot: {
        schemaVersion: 1,
        label: null,
        recipientName: "Phase 8 Customer",
        phone: null,
        addressLine1: "Test road",
        addressLine2: null,
        city: "Pune",
        state: "Maharashtra",
        postalCode,
        country: "IN",
        landmark: null,
      },
      status,
      subtotal: "100.00",
      discountAmount: "0.00",
      total: "100.00",
      currency: "INR",
      idempotencyKey: randomUUID(),
      requestFingerprint: randomUUID(),
    },
  });
  bookingIds.push(booking.id);
  for (let index = 0; index < itemCount; index++) {
    const item = await db.bookingItem.create({
      data: {
        bookingId: booking.id,
        testId,
        testVersionId: versionId,
        testCodeSnapshot: `P8TEST${index}`,
        testNameSnapshot: `Phase 8 test ${index}`,
        definitionSnapshot: definition,
        unitPrice: "100.00",
        currency: "INR",
        displayOrder: index,
      },
    });
    bookingItemIds.push(item.id);
  }
  if (status === "CONFIRMED") {
    await db.payment.create({
      data: {
        bookingId: booking.id,
        customerUserId,
        provider: "TEST",
        providerOrderId: `p8_order_${randomUUID()}`,
        providerPaymentId: `p8_pay_${randomUUID()}`,
        amount: "100.00",
        currency: "INR",
        status: "PAID",
        idempotencyKey: randomUUID(),
        verifiedAt: new Date(),
      },
    });
  }
  return booking.id;
}

beforeAll(async () => {
  db = createMongoDbClient();
  const [admin, lab] = await Promise.all([
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "ADMIN" } } } },
    }),
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "LAB_ASSISTANT" } } } },
    }),
  ]);
  adminId = admin.id;
  labId = lab.id;
  const zones = await Promise.all([
    db.zone.create({ data: { code: `P8A${nonce}`, name: "Phase 8 A" } }),
    db.zone.create({ data: { code: `P8B${nonce}`, name: "Phase 8 B" } }),
  ]);
  zoneA = zones[0].id;
  zoneB = zones[1].id;
  zoneIds.push(zoneA, zoneB);
  const postals = [
    String(100000 + (randomBytes(4).readUInt32BE(0) % 400000)),
    String(500000 + (randomBytes(4).readUInt32BE(0) % 400000)),
  ];
  for (let index = 0; index < 2; index++) {
    const area = await db.zoneServiceArea.create({
      data: {
        zoneId: zones[index].id,
        postalCode: postals[index],
        customerArrangedCourierAvailable: true,
        bostaurusPickupAvailable: true,
      },
    });
    areaIds.push(area.id);
    const customer = await db.user.create({
      data: {
        phone: `+916${String(randomBytes(4).readUInt32BE(0)).padStart(9, "0").slice(0, 9)}`,
        name: "Phase 8 Customer",
        accountType: "CUSTOMER",
        isStaff: false,
        customerProfile: { create: { fullName: "Phase 8 Customer" } },
      },
    });
    customerIds.push(customer.id);
    const address = await db.address.create({
      data: {
        userId: customer.id,
        recipientName: "Phase 8 Customer",
        addressLine1: "Test road",
        city: "Pune",
        state: "Maharashtra",
        postalCode: postals[index],
      },
    });
    addressIds.push(address.id);
  }
  await db.userZone.createMany({
    data: [
      { userId: adminId, zoneId: zoneA },
      { userId: labId, zoneId: zoneA },
    ],
    skipDuplicates: true,
  });
  const category = await db.testCategory.create({
    data: { code: `P8CAT${nonce}`, name: "Phase 8 category" },
  });
  categoryId = category.id;
  const type = await db.sampleType.create({
    data: { code: `P8SOIL${nonce}`, name: "Phase 8 soil", defaultUnit: "g" },
  });
  sampleTypeId = type.id;
  const test = await db.test.create({
    data: {
      code: `P8TEST${nonce}`,
      name: "Phase 8 test",
      categoryId,
      versions: {
        create: {
          versionNumber: 1,
          sampleTypeId,
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
      },
    },
    include: { versions: true },
  });
  testId = test.id;
  versionId = test.versions[0].id;
  ownBooking = await createBooking(customerIds[0], zoneA, addressIds[0], postals[0]);
  pickupBooking = await createBooking(customerIds[0], zoneA, addressIds[0], postals[0]);
  concurrentBooking = await createBooking(
    customerIds[0],
    zoneA,
    addressIds[0],
    postals[0],
    "CONFIRMED",
    2,
  );
  rejectionBooking = await createBooking(customerIds[0], zoneA, addressIds[0], postals[0]);
  unpaidBooking = await createBooking(
    customerIds[0],
    zoneA,
    addressIds[0],
    postals[0],
    "AWAITING_PAYMENT",
  );
  outsideBooking = await createBooking(customerIds[1], zoneB, addressIds[1], postals[1]);
}, 180000);

afterAll(async () => {
  if (!db) return;
  const labTestIds = (
    await db.labTest.findMany({
      where: { sample: { is: { bookingId: { in: bookingIds } } } },
      select: { id: true },
    })
  ).map((test) => test.id);
  await db.labResultParameter.deleteMany({
    where: { labResult: { is: { labTestId: { in: labTestIds } } } },
  });
  await db.labResult.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTestEvent.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTestParameter.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTestSampleContext.deleteMany({ where: { labTestId: { in: labTestIds } } });
  await db.labTest.deleteMany({ where: { id: { in: labTestIds } } });
  await db.sampleEvent.deleteMany({ where: { sample: { bookingId: { in: bookingIds } } } });
  await db.shipmentEvent.deleteMany({ where: { shipment: { bookingId: { in: bookingIds } } } });
  await db.auditLog.deleteMany({
    where: { resourceType: { in: ["Shipment", "Sample", "LabTest"] }, zoneId: { in: zoneIds } },
  });
  await db.sample.deleteMany({ where: { bookingId: { in: bookingIds } } });
  await db.shipment.deleteMany({ where: { bookingId: { in: bookingIds } } });
  await db.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
  await db.bookingItem.deleteMany({ where: { id: { in: bookingItemIds } } });
  await db.booking.deleteMany({ where: { id: { in: bookingIds } } });
  await db.testVersion.deleteMany({ where: { id: versionId } });
  await db.test.deleteMany({ where: { id: testId } });
  await db.sampleType.deleteMany({ where: { id: sampleTypeId } });
  await db.testCategory.deleteMany({ where: { id: categoryId } });
  await db.userZone.deleteMany({ where: { zoneId: { in: zoneIds } } });
  await db.address.deleteMany({ where: { id: { in: addressIds } } });
  await db.zoneServiceArea.deleteMany({ where: { id: { in: areaIds } } });
  await db.user.deleteMany({ where: { id: { in: customerIds } } });
  await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
  await db.$disconnect();
}, 180000);

describe("Phase 8 sample logistics and intake", () => {
  it("gates logistics by verified payment and customer ownership", async () => {
    await expect(
      requestBostaurusPickup(db, customerIds[0], unpaidBooking, {}, randomUUID()),
    ).rejects.toMatchObject({ code: "LOGISTICS_NOT_AVAILABLE" });
    await expect(
      requestBostaurusPickup(db, customerIds[1], ownBooking, {}, randomUUID()),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      createOwnCourierShipment(
        db,
        customerIds[0],
        ownBooking,
        {
          courierProvider: "Courier",
          trackingNumber: "bad space",
          dispatchedAt: new Date().toISOString(),
        },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("creates customer courier samples from immutable booking requirements", async () => {
    const body = {
      courierProvider: "Customer Courier",
      trackingNumber: `AWB${nonce}`,
      dispatchedAt: new Date().toISOString(),
      remarks: "Sealed package",
    };
    const shipment = await createOwnCourierShipment(
      db,
      customerIds[0],
      ownBooking,
      body,
      randomUUID(),
    );
    expect(shipment.flow).toBe("CUSTOMER_COURIER");
    expect(shipment.status).toBe("IN_TRANSIT");
    expect(shipment.samples).toHaveLength(1);
    expect(shipment.samples[0]).toMatchObject({
      sampleType: { code: "SOIL", name: "Soil" },
      requiredQuantity: "50.000",
      collectionRequirements: "Seal before courier collection",
    });
    expect(
      (await createOwnCourierShipment(db, customerIds[0], ownBooking, body, randomUUID())).id,
    ).toBe(shipment.id);
    expect((await getCustomerLogistics(db, customerIds[0], ownBooking)).shipment?.id).toBe(
      shipment.id,
    );
    await expect(
      requestBostaurusPickup(db, customerIds[0], ownBooking, {}, randomUUID()),
    ).rejects.toMatchObject({ code: "LOGISTICS_ALREADY_SELECTED" });
  });

  it("supports pickup scheduling and validates shipment transitions", async () => {
    const requested = await requestBostaurusPickup(
      db,
      customerIds[0],
      pickupBooking,
      { remarks: "Morning preferred" },
      randomUUID(),
    );
    expect(requested.status).toBe("PICKUP_REQUESTED");
    await expect(
      updateStaffShipment(
        db,
        adminId,
        requested.id,
        { status: "DELIVERED", deliveredAt: new Date().toISOString() },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "INVALID_LOGISTICS_TRANSITION" });
    const scheduled = await updateStaffShipment(
      db,
      adminId,
      requested.id,
      {
        status: "PICKUP_SCHEDULED",
        courierProvider: "Bostaurus Courier",
        pickupReference: `PICK${nonce}`,
        scheduledPickupAt: new Date(Date.now() + 3600000).toISOString(),
      },
      randomUUID(),
    );
    expect(scheduled.status).toBe("PICKUP_SCHEDULED");
    await expect(
      updateStaffShipment(
        db,
        adminId,
        requested.id,
        {
          status: "PICKED_UP",
          trackingNumber: `AWB${nonce}`,
          pickedUpAt: new Date().toISOString(),
        },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    const picked = await updateStaffShipment(
      db,
      adminId,
      requested.id,
      {
        status: "PICKED_UP",
        trackingNumber: `PICKAWB${nonce}`,
        pickedUpAt: new Date().toISOString(),
      },
      randomUUID(),
    );
    expect(picked.status).toBe("PICKED_UP");
    await updateStaffShipment(
      db,
      adminId,
      requested.id,
      { status: "IN_TRANSIT", dispatchedAt: new Date().toISOString() },
      randomUUID(),
    );
    const delivered = await updateStaffShipment(
      db,
      adminId,
      requested.id,
      { status: "DELIVERED", deliveredAt: new Date().toISOString() },
      randomUUID(),
    );
    expect(delivered.events?.map((event) => event.eventType)).toEqual(
      expect.arrayContaining([
        "PICKUP_REQUESTED",
        "PICKUP_SCHEDULED",
        "PICKED_UP",
        "IN_TRANSIT",
        "DELIVERED",
      ]),
    );
  });

  it("records receipt, acceptance, rejection, and append-only custody", async () => {
    const own = await getCustomerLogistics(db, customerIds[0], ownBooking);
    const sampleId = own.samples[0].id;
    const received = await receiveSample(
      db,
      labId,
      sampleId,
      { receivedQuantity: "49.500", condition: "ACCEPTABLE", specimenContainer: "Sterile pouch" },
      randomUUID(),
    );
    expect(received.status).toBe("RECEIVED");
    const accepted = await acceptSample(db, labId, sampleId, {}, randomUUID());
    expect(accepted.status).toBe("ACCEPTED");
    expect(accepted.accessionNumber).toMatch(/^BST-ACC-[0-9]{4}-[0-9]{10}$/);
    expect(accepted.events?.map((event) => event.eventType)).toEqual(
      expect.arrayContaining(["SAMPLE_RECEIVED", "ACCESSION_CREATED", "SAMPLE_ACCEPTED"]),
    );

    const rejectedShipment = await createOwnCourierShipment(
      db,
      customerIds[0],
      rejectionBooking,
      {
        courierProvider: "Reject Courier",
        trackingNumber: `REJECT${nonce}`,
        dispatchedAt: new Date().toISOString(),
      },
      randomUUID(),
    );
    const rejectedId = rejectedShipment.samples[0].id;
    await receiveSample(
      db,
      labId,
      rejectedId,
      { receivedQuantity: "10.000", condition: "INSUFFICIENT" },
      randomUUID(),
    );
    const rejected = await rejectSample(
      db,
      labId,
      rejectedId,
      { rejectionReason: "Insufficient sample quantity" },
      randomUUID(),
    );
    expect(rejected).toMatchObject({ status: "REJECTED", accessionNumber: null });
  });

  it("generates unique accessions concurrently and enforces zone scope", async () => {
    const shipment = await createOwnCourierShipment(
      db,
      customerIds[0],
      concurrentBooking,
      {
        courierProvider: "Concurrent Courier",
        trackingNumber: `CONCURRENT${nonce}`,
        dispatchedAt: new Date().toISOString(),
      },
      randomUUID(),
    );
    await Promise.all(
      shipment.samples.map((sample) =>
        receiveSample(
          db,
          labId,
          sample.id,
          { receivedQuantity: "50.000", condition: "ACCEPTABLE" },
          randomUUID(),
        ),
      ),
    );
    const accepted = await Promise.all(
      shipment.samples.map((sample) => acceptSample(db, labId, sample.id, {}, randomUUID())),
    );
    expect(new Set(accepted.map((sample) => sample.accessionNumber)).size).toBe(2);
    expect(new Set(accepted.map((sample) => sample.barcode)).size).toBe(2);

    const outside = await requestBostaurusPickup(
      db,
      customerIds[1],
      outsideBooking,
      {},
      randomUUID(),
    );
    await expect(getStaffShipment(db, adminId, outside.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(getStaffSample(db, labId, outside.samples[0].id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(
      (await listStaffShipments(db, adminId, 1, 100)).items.some((item) => item.id === outside.id),
    ).toBe(false);
    expect(
      (await listStaffSamples(db, labId, 1, 100)).items.some(
        (item) => item.id === outside.samples[0].id,
      ),
    ).toBe(false);
  });
});
