import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/server/db/types";
import { createCustomerSession } from "@/server/auth/customer";
import {
  cancelCustomerBooking,
  createBooking,
  getCustomerBooking,
  getStaffBooking,
  listCustomerBookings,
  listStaffBookings,
} from "@/server/modules/booking/service";

const routeState = vi.hoisted(() => ({ db: null as unknown as PrismaClient }));
vi.mock("@/server/db/prisma", () => ({ getPrisma: () => routeState.db }));
import { POST as createRoute, GET as listRoute } from "@/app/api/v1/bookings/route";
import { GET as detailRoute } from "@/app/api/v1/bookings/[id]/route";

const nonce = randomBytes(6).toString("hex").toUpperCase();
const customerIds: string[] = [];
const zoneIds: string[] = [];
const testIds: string[] = [];
const phones = [
  "+919" + randomBytes(5).readUInt32BE(0).toString().padStart(9, "0").slice(0, 9),
  "+918" + randomBytes(5).readUInt32BE(0).toString().padStart(9, "0").slice(0, 9),
];
let db: PrismaClient;
let addressA = "";
let addressB = "";
let unserviceableAddress = "";
let packageId = "";
let categoryId = "";
let sampleTypeId = "";
let version1Id = "";
let version2Id = "";
let superId = "";
let adminId = "";
let labId = "";
let zoneA = "";
let zoneB = "";
let directBookingId = "";
let packageBookingId = "";
let otherZoneBookingId = "";

async function freePostalCode() {
  for (let attempt = 0; attempt < 30; attempt++) {
    const value = String(100000 + (randomBytes(4).readUInt32BE(0) % 900000));
    if (!(await db.zoneServiceArea.findUnique({ where: { postalCode: value } }))) return value;
  }
  throw new Error("Could not find test postal code");
}

beforeAll(async () => {
  db = createMongoDbClient();
  routeState.db = db;
  const [superUser, adminUser, labUser] = await Promise.all([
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
  adminId = adminUser.id;
  labId = labUser.id;
  const firstZone = await db.zone.create({ data: { code: "P6A" + nonce, name: "Phase 6 A" } });
  zoneA = firstZone.id;
  zoneIds.push(zoneA);
  const secondZone = await db.zone.create({ data: { code: "P6B" + nonce, name: "Phase 6 B" } });
  zoneB = secondZone.id;
  zoneIds.push(zoneB);
  const postalA = await freePostalCode();
  const postalB = await freePostalCode();
  await db.zoneServiceArea.create({ data: { zoneId: zoneA, postalCode: postalA } });
  await db.zoneServiceArea.create({ data: { zoneId: zoneB, postalCode: postalB } });
  await db.userZone.create({ data: { userId: adminId, zoneId: zoneA } });
  for (let index = 0; index < 2; index++) {
    const user = await db.user.create({
      data: {
        phone: phones[index],
        name: "Phase 6 Customer",
        accountType: "CUSTOMER",
        isStaff: false,
        customerProfile: { create: { fullName: "Phase 6 Customer" } },
      },
    });
    customerIds.push(user.id);
  }
  const firstAddress = await db.address.create({
    data: {
      userId: customerIds[0],
      recipientName: "Customer A",
      addressLine1: "Original road",
      city: "Pune",
      state: "Maharashtra",
      postalCode: postalA,
    },
  });
  addressA = firstAddress.id;
  const secondAddress = await db.address.create({
    data: {
      userId: customerIds[1],
      recipientName: "Customer B",
      addressLine1: "Second road",
      city: "Nashik",
      state: "Maharashtra",
      postalCode: postalB,
    },
  });
  addressB = secondAddress.id;
  const thirdAddress = await db.address.create({
    data: {
      userId: customerIds[0],
      recipientName: "Customer A",
      addressLine1: "Out of area",
      city: "Pune",
      state: "Maharashtra",
      postalCode: await freePostalCode(),
    },
  });
  unserviceableAddress = thirdAddress.id;
  const category = await db.testCategory.create({
    data: { code: "P6CAT" + nonce, name: "Phase 6 category" },
  });
  categoryId = category.id;
  const sample = await db.sampleType.create({
    data: { code: "P6SMP" + nonce, name: "Phase 6 sample" },
  });
  sampleTypeId = sample.id;
  const yesterday = new Date(Date.now() - 86400000);
  for (let index = 0; index < 2; index++) {
    const test = await db.test.create({
      data: {
        code: "P6T" + index + nonce,
        name: "Phase 6 test " + index,
        categoryId,
        versions: {
          create: {
            versionNumber: 1,
            status: "PUBLISHED",
            sampleTypeId,
            sampleQuantity: "50.000",
            sampleQuantityUnit: "g",
            customerInstructions: "Original instructions",
            turnaroundHours: 48,
            publishedAt: yesterday,
          },
        },
        prices: {
          create: {
            amount: index === 0 ? "100.00" : "200.00",
            currency: "INR",
            effectiveFrom: yesterday,
          },
        },
      },
      include: { versions: true },
    });
    testIds.push(test.id);
    if (index === 0) version1Id = test.versions[0].id;
  }
  const draft = await db.testVersion.create({
    data: {
      testId: testIds[0],
      versionNumber: 2,
      status: "DRAFT",
      sampleTypeId,
      customerInstructions: "Future instructions",
    },
  });
  version2Id = draft.id;
  const testPackage = await db.testPackage.create({
    data: {
      code: "P6PKG" + nonce,
      name: "Phase 6 package",
      items: {
        create: [
          { testId: testIds[0], displayOrder: 0 },
          { testId: testIds[1], displayOrder: 1 },
        ],
      },
      prices: { create: { amount: "250.00", currency: "INR", effectiveFrom: yesterday } },
    },
  });
  packageId = testPackage.id;
}, 120000);

afterAll(async () => {
  if (!db) return;
  await db.auditLog.deleteMany({
    where: { actorUserId: { in: customerIds }, resourceType: "Booking" },
  });
  await db.booking.deleteMany({ where: { customerUserId: { in: customerIds } } });
  await db.userZone.deleteMany({ where: { zoneId: { in: zoneIds } } });
  await db.zoneServiceArea.deleteMany({ where: { zoneId: { in: zoneIds } } });
  await db.address.deleteMany({ where: { userId: { in: customerIds } } });
  await db.user.deleteMany({ where: { id: { in: customerIds } } });
  if (packageId) {
    await db.testPackageItem.deleteMany({ where: { packageId } });
    await db.testPackagePrice.deleteMany({ where: { packageId } });
    await db.testPackage.delete({ where: { id: packageId } });
  }
  await db.testPrice.deleteMany({ where: { testId: { in: testIds } } });
  await db.testVersion.deleteMany({ where: { testId: { in: testIds } } });
  await db.test.deleteMany({ where: { id: { in: testIds } } });
  if (sampleTypeId) await db.sampleType.delete({ where: { id: sampleTypeId } });
  if (categoryId) await db.testCategory.delete({ where: { id: categoryId } });
  await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
  await db.$disconnect();
}, 120000);

function create(
  customerId: string,
  addressId: string,
  testSelection: string[],
  packageSelection: string[],
  key = randomUUID(),
) {
  return createBooking(
    db,
    customerId,
    { addressId, testIds: testSelection, packageIds: packageSelection },
    key,
    randomUUID(),
  );
}

describe("booking engine", () => {
  it("enforces address ownership, serviceability, and server-only pricing inputs", async () => {
    await expect(create(customerIds[0], addressB, [testIds[0]], [])).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      create(customerIds[0], unserviceableAddress, [testIds[0]], []),
    ).rejects.toMatchObject({
      code: "ADDRESS_NOT_SERVICEABLE",
    });
    await expect(
      createBooking(
        db,
        customerIds[0],
        { addressId: addressA, testIds: [testIds[0]], total: "0.01" },
        randomUUID(),
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("freezes the current published version, price, and address", async () => {
    const booked = await create(customerIds[0], addressA, [testIds[0]], []);
    directBookingId = booked.id;
    expect(booked.bookingNumber).toMatch(/^BST-[0-9]{8,}$/);
    expect(booked.status).toBe("AWAITING_PAYMENT");
    expect(booked.total).toBe("100.00");
    expect(booked.items[0].testVersionId).toBe(version1Id);
    expect(booked.items[0].definition.customerInstructions).toBe("Original instructions");
    await db.test.update({ where: { id: testIds[0] }, data: { name: "Renamed current test" } });
    await db.address.update({ where: { id: addressA }, data: { addressLine1: "Edited road" } });
    await db.testVersion.update({ where: { id: version1Id }, data: { status: "RETIRED" } });
    await db.testVersion.update({
      where: { id: version2Id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
    await db.testPrice.create({
      data: { testId: testIds[0], amount: "175.00", currency: "INR", effectiveFrom: new Date() },
    });
    const historical = await getCustomerBooking(db, customerIds[0], booked.id);
    expect(historical.total).toBe("100.00");
    expect(historical.items[0].testName).toBe("Phase 6 test 0");
    expect(historical.items[0].definition.customerInstructions).toBe("Original instructions");
    expect(historical.address.addressLine1).toBe("Original road");
    const current = await create(customerIds[0], addressA, [testIds[0]], []);
    expect(current.total).toBe("175.00");
    expect(current.items[0].testVersionId).toBe(version2Id);
  });

  it("expands packages once, allocates package price, and rejects overlapping entitlements", async () => {
    const booked = await create(customerIds[0], addressA, [], [packageId]);
    packageBookingId = booked.id;
    expect(booked.items).toHaveLength(2);
    expect(booked.items.every((item) => item.sourcePackageId === packageId)).toBe(true);
    expect(booked.items.map((item) => item.unitPrice)).toEqual(["125.00", "125.00"]);
    expect(booked.items[0].sourcePackagePrice).toBe("250.00");
    expect(booked.total).toBe("250.00");
    await expect(create(customerIds[0], addressA, [testIds[0]], [packageId])).rejects.toMatchObject(
      { code: "BOOKING_SELECTION_INVALID" },
    );
  });

  it("replays an identical idempotency key and rejects a changed payload", async () => {
    const key = randomUUID();
    const first = await create(customerIds[0], addressA, [testIds[1]], [], key);
    const replay = await create(customerIds[0], addressA, [testIds[1]], [], key);
    expect(replay.id).toBe(first.id);
    expect(
      await db.booking.count({ where: { customerUserId: customerIds[0], idempotencyKey: key } }),
    ).toBe(1);
    await expect(create(customerIds[0], addressA, [testIds[0]], [], key)).rejects.toMatchObject({
      code: "IDEMPOTENCY_CONFLICT",
    });
  });

  it("isolates customer list/detail and enforces cancellation states", async () => {
    expect((await listCustomerBookings(db, customerIds[1], 1, 20)).items).toHaveLength(0);
    await expect(getCustomerBooking(db, customerIds[1], directBookingId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const cancelled = await cancelCustomerBooking(
      db,
      customerIds[0],
      directBookingId,
      randomUUID(),
    );
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancelledAt).not.toBeNull();
    await expect(
      cancelCustomerBooking(db, customerIds[0], directBookingId, randomUUID()),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_CANCELLABLE" });
    await db.booking.update({ where: { id: packageBookingId }, data: { status: "CONFIRMED" } });
    await expect(
      cancelCustomerBooking(db, customerIds[0], packageBookingId, randomUUID()),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_CANCELLABLE" });
  });

  it("applies Super Admin global, Admin zone, and Lab Assistant denied read access", async () => {
    const other = await create(customerIds[1], addressB, [testIds[1]], []);
    otherZoneBookingId = other.id;
    const global = await listStaffBookings(db, superId, 1, 50);
    expect(global.items.some((item) => item.id === directBookingId)).toBe(true);
    expect(global.items.some((item) => item.id === otherZoneBookingId)).toBe(true);
    const scoped = await listStaffBookings(db, adminId, 1, 50);
    expect(scoped.items.some((item) => item.id === directBookingId)).toBe(true);
    expect(scoped.items.some((item) => item.id === otherZoneBookingId)).toBe(false);
    await expect(getStaffBooking(db, adminId, otherZoneBookingId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(listStaffBookings(db, labId, 1, 50)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("serves authenticated create/list/detail envelopes and denies cross-customer route access", async () => {
    const first = await createCustomerSession(db, customerIds[0]);
    const second = await createCustomerSession(db, customerIds[1]);
    const key = randomUUID();
    const request = new Request("https://lab.test/api/v1/bookings", {
      method: "POST",
      headers: {
        authorization: "Bearer " + first.accessToken,
        "content-type": "application/json",
        "idempotency-key": key,
      },
      body: JSON.stringify({ addressId: addressA, testIds: [testIds[1]] }),
    });
    const created = await createRoute(request);
    const response = await created.json();
    expect(created.status).toBe(201);
    expect(response.success).toBe(true);
    expect(response.data.total).toBe("200.00");
    const listed = await listRoute(
      new Request("https://lab.test/api/v1/bookings", {
        headers: { authorization: "Bearer " + first.accessToken },
      }),
    );
    expect(
      (await listed.json()).data.items.some((item: { id: string }) => item.id === response.data.id),
    ).toBe(true);
    const denied = await detailRoute(
      new Request("https://lab.test/api/v1/bookings/" + response.data.id, {
        headers: { authorization: "Bearer " + second.accessToken },
      }),
    );
    expect(denied.status).toBe(404);
    const replay = await createRoute(
      new Request("https://lab.test/api/v1/bookings", {
        method: "POST",
        headers: {
          authorization: "Bearer " + first.accessToken,
          "content-type": "application/json",
          "idempotency-key": key,
        },
        body: JSON.stringify({ addressId: addressA, testIds: [testIds[1]] }),
      }),
    );
    expect((await replay.json()).data.id).toBe(response.data.id);
  });
});
