import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/server/db/types";
import { TestPaymentProvider } from "@/server/modules/payment/provider";
import {
  createPaymentOrder,
  getStaffPayment,
  handlePaymentWebhook,
  listCustomerPayments,
  listStaffPayments,
  verifyCustomerPayment,
} from "@/server/modules/payment/service";

const nonce = randomBytes(5).toString("hex").toUpperCase();
const provider = new TestPaymentProvider(randomBytes(32).toString("hex"));
const customerIds: string[] = [];
const zoneIds: string[] = [];
const bookingIds: string[] = [];
const eventIds: string[] = [];
let db: PrismaClient;
let superId = "";
let adminId = "";
let labId = "";
let primaryBooking = "";
let retryBooking = "";
let raceBooking = "";
let cancelledBooking = "";
let outsideBooking = "";

async function booking(
  customerUserId: string,
  serviceZoneId: string,
  status: "AWAITING_PAYMENT" | "CANCELLED" = "AWAITING_PAYMENT",
) {
  const number = "BST-" + String(randomBytes(6).readUIntBE(0, 6)).padStart(15, "0");
  const created = await db.booking.create({
    data: {
      bookingNumber: number,
      customerUserId,
      serviceZoneId,
      sourceAddressId: randomUUID(),
      addressSnapshot: {},
      status,
      subtotal: "123.45",
      discountAmount: "0.00",
      total: "123.45",
      currency: "INR",
      idempotencyKey: randomUUID(),
      requestFingerprint: randomUUID(),
    },
  });
  bookingIds.push(created.id);
  return created.id;
}

async function create(
  customerId: string,
  bookingId: string,
  key = randomUUID(),
  body: unknown = {},
) {
  return createPaymentOrder(db, customerId, bookingId, body, key, randomUUID(), provider);
}

async function webhook(
  orderId: string,
  paymentId: string,
  eventType: "payment.captured" | "payment.failed",
  eventId = randomUUID(),
) {
  const raw = Buffer.from(
    JSON.stringify({
      event: eventType,
      payload: { payment: { entity: { id: paymentId, order_id: orderId } } },
    }),
  );
  eventIds.push(eventId);
  return handlePaymentWebhook(db, raw, provider.signWebhook(raw), eventId, randomUUID(), provider);
}

beforeAll(async () => {
  db = createMongoDbClient();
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
  for (let index = 0; index < 2; index++) {
    const zone = await db.zone.create({
      data: { code: `P7${index}${nonce}`, name: `Phase 7 ${index}` },
    });
    zoneIds.push(zone.id);
    const customer = await db.user.create({
      data: {
        phone: "+917" + String(randomBytes(4).readUInt32BE(0)).padStart(9, "0").slice(0, 9),
        name: "Phase 7 Customer",
        accountType: "CUSTOMER",
        isStaff: false,
        customerProfile: { create: { fullName: "Phase 7 Customer" } },
      },
    });
    customerIds.push(customer.id);
  }
  await db.userZone.create({ data: { userId: adminId, zoneId: zoneIds[0] } });
  primaryBooking = await booking(customerIds[0], zoneIds[0]);
  retryBooking = await booking(customerIds[0], zoneIds[0]);
  raceBooking = await booking(customerIds[0], zoneIds[0]);
  cancelledBooking = await booking(customerIds[0], zoneIds[0], "CANCELLED");
  outsideBooking = await booking(customerIds[1], zoneIds[1]);
}, 120000);

afterAll(async () => {
  if (!db) return;
  await db.paymentEvent.deleteMany({ where: { providerEventId: { in: eventIds } } });
  await db.auditLog.deleteMany({
    where: {
      actorUserId: { in: customerIds },
      action: {
        in: ["PAYMENT_ATTEMPT_CREATED", "PAYMENT_VERIFIED", "PAYMENT_FAILED", "BOOKING_CONFIRMED"],
      },
    },
  });
  await db.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
  await db.booking.deleteMany({ where: { id: { in: bookingIds } } });
  await db.userZone.deleteMany({ where: { zoneId: { in: zoneIds } } });
  await db.user.deleteMany({ where: { id: { in: customerIds } } });
  await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
  await db.$disconnect();
}, 120000);

describe("payment verification and reconciliation", () => {
  it("uses booking total, enforces ownership, and reserves idempotently", async () => {
    await expect(create(customerIds[1], primaryBooking)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      create(customerIds[0], primaryBooking, randomUUID(), { amount: "0.01" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const key = randomUUID();
    const first = await create(customerIds[0], primaryBooking, key);
    expect(first.payment.amount).toBe("123.45");
    expect(first.checkout?.amountMinor).toBe(12345);
    expect((await create(customerIds[0], primaryBooking, key)).payment.id).toBe(first.payment.id);
    expect((await create(customerIds[0], primaryBooking, randomUUID())).payment.id).toBe(
      first.payment.id,
    );
    expect(await db.payment.count({ where: { bookingId: primaryBooking } })).toBe(1);
    await expect(listCustomerPayments(db, customerIds[1], primaryBooking)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("requires a valid signature and captured provider payment before confirming", async () => {
    const attempt = (await create(customerIds[0], primaryBooking)).payment;
    const captured = provider.capture(attempt.providerOrderId!);
    const input = {
      providerOrderId: attempt.providerOrderId!,
      providerPaymentId: captured.id,
      signature: "0".repeat(64),
    };
    await expect(
      verifyCustomerPayment(db, customerIds[0], attempt.id, input, randomUUID(), provider),
    ).rejects.toMatchObject({ code: "PAYMENT_INVALID_RESULT" });
    await expect(
      verifyCustomerPayment(db, customerIds[1], attempt.id, input, randomUUID(), provider),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await db.booking.findUniqueOrThrow({ where: { id: primaryBooking } })).status).toBe(
      "AWAITING_PAYMENT",
    );
    input.signature = captured.signature;
    const paid = await verifyCustomerPayment(
      db,
      customerIds[0],
      attempt.id,
      input,
      randomUUID(),
      provider,
    );
    expect(paid.status).toBe("PAID");
    expect(paid.bookingStatus).toBe("CONFIRMED");
    expect(paid.exception).toBe(false);
    expect((await db.booking.findUniqueOrThrow({ where: { id: primaryBooking } })).status).toBe(
      "CONFIRMED",
    );
    expect(
      (await verifyCustomerPayment(db, customerIds[0], attempt.id, input, randomUUID(), provider))
        .id,
    ).toBe(attempt.id);
    await expect(create(customerIds[0], primaryBooking, randomUUID())).rejects.toMatchObject({
      code: "PAYMENT_NOT_PAYABLE",
    });
  });

  it("keeps a failed attempt and allows a new attempt; cancelled booking is not payable", async () => {
    await expect(create(customerIds[0], cancelledBooking)).rejects.toMatchObject({
      code: "PAYMENT_NOT_PAYABLE",
    });
    const first = (await create(customerIds[0], retryBooking)).payment;
    const failedId = provider.fail(first.providerOrderId!);
    await webhook(first.providerOrderId!, failedId, "payment.failed");
    expect((await db.payment.findUniqueOrThrow({ where: { id: first.id } })).status).toBe("FAILED");
    expect((await db.booking.findUniqueOrThrow({ where: { id: retryBooking } })).status).toBe(
      "AWAITING_PAYMENT",
    );
    const second = (await create(customerIds[0], retryBooking, randomUUID())).payment;
    expect(second.id).not.toBe(first.id);
    expect(await db.payment.count({ where: { bookingId: retryBooking } })).toBe(2);
  });

  it("handles duplicate webhook and app verification racing with capture", async () => {
    const attempt = (await create(customerIds[0], raceBooking)).payment;
    const captured = provider.capture(attempt.providerOrderId!);
    const eventId = randomUUID();
    const [webhookResult, verified] = await Promise.all([
      webhook(attempt.providerOrderId!, captured.id, "payment.captured", eventId),
      verifyCustomerPayment(
        db,
        customerIds[0],
        attempt.id,
        {
          providerOrderId: attempt.providerOrderId,
          providerPaymentId: captured.id,
          signature: captured.signature,
        },
        randomUUID(),
        provider,
      ),
    ]);
    expect(webhookResult.accepted).toBe(true);
    expect(verified?.status).toBe("PAID");
    await webhook(attempt.providerOrderId!, captured.id, "payment.captured", eventId);
    expect(await db.paymentEvent.count({ where: { providerEventId: eventId } })).toBe(1);
    expect(await db.payment.count({ where: { bookingId: raceBooking, status: "PAID" } })).toBe(1);
    expect((await db.booking.findUniqueOrThrow({ where: { id: raceBooking } })).status).toBe(
      "CONFIRMED",
    );
    expect(
      await db.auditLog.count({
        where: { resourceType: "Booking", resourceId: raceBooking, action: "BOOKING_CONFIRMED" },
      }),
    ).toBe(1);
  });

  it("scopes staff payments and denies Lab Assistant", async () => {
    await create(customerIds[1], outsideBooking);
    const admin = await listStaffPayments(db, adminId, 1, 20);
    const superAdmin = await listStaffPayments(db, superId, 1, 20);
    expect(admin.items.some((item) => item.bookingId === outsideBooking)).toBe(false);
    expect(superAdmin.items.some((item) => item.bookingId === outsideBooking)).toBe(true);
    const outside = superAdmin.items.find((item) => item.bookingId === outsideBooking)!;
    await expect(getStaffPayment(db, adminId, outside.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(listStaffPayments(db, labId, 1, 20)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
