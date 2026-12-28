import "dotenv/config";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import { getOperationalAnalytics } from "@/server/modules/analytics/service";
import {
  emitBusinessNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerDevice,
  revokeDevice,
} from "@/server/modules/notification/service";
import type { PushProvider } from "@/server/modules/notification/push";
import { enforceRateLimit } from "@/server/security/rate-limit";

const prefix = `p12-${randomBytes(5).toString("hex")}`;
let db: PrismaClient;
const userIds: string[] = [];
const zoneIds: string[] = [];
const bookingIds: string[] = [];

class InvalidTokenProvider implements PushProvider {
  async send(): Promise<string> {
    throw { code: "messaging/registration-token-not-registered" };
  }
}

beforeAll(async () => {
  vi.stubEnv("APP_ENV", "test");
  vi.stubEnv("IN_APP_NOTIFICATIONS_ENABLED", "true");
  vi.stubEnv("PUSH_NOTIFICATIONS_ENABLED", "false");
  db = createMongoDbClient();
});

afterAll(async () => {
  if (!db) return;
  await db.rateLimitBucket.deleteMany({ where: { namespace: { startsWith: prefix } } });
  await db.booking.deleteMany({ where: { id: { in: bookingIds } } });
  await db.userZone.deleteMany({ where: { userId: { in: userIds } } });
  await db.userRole.deleteMany({ where: { userId: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
  await db.$disconnect();
  vi.unstubAllEnvs();
});

describe("Phase 12 notifications and controls", () => {
  it("enforces notification and device ownership plus read transitions", async () => {
    const first = await db.user.create({
      data: {
        name: prefix,
        phone: `+9198${randomBytes(5).toString("hex").replace(/[a-f]/g, "7").slice(0, 8)}`,
        accountType: "CUSTOMER",
        customerProfile: { create: { fullName: prefix } },
      },
    });
    const second = await db.user.create({
      data: {
        name: `${prefix}-two`,
        phone: `+9197${randomBytes(5).toString("hex").replace(/[a-f]/g, "6").slice(0, 8)}`,
        accountType: "CUSTOMER",
        customerProfile: { create: { fullName: `${prefix}-two` } },
      },
    });
    userIds.push(first.id, second.id);
    const notification = await emitBusinessNotification(db, {
      type: "BOOKING_CREATED",
      recipientUserId: first.id,
      bookingId: `${prefix}-booking`,
      bookingNumber: "BST-P12",
    });
    expect((await listNotifications(db, first.id, {})).unread).toBe(1);
    expect((await listNotifications(db, second.id, {})).items).toHaveLength(0);
    await expect(markNotificationRead(db, second.id, notification!.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect((await markNotificationRead(db, first.id, notification!.id)).readAt).not.toBeNull();
    expect((await markAllNotificationsRead(db, first.id)).updated).toBe(0);

    const device = await registerDevice(db, first.id, {
      token: `${prefix}-device-token-0123456789`,
      platform: "ANDROID",
    });
    await expect(
      registerDevice(db, second.id, {
        token: `${prefix}-device-token-0123456789`,
        platform: "ANDROID",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(revokeDevice(db, second.id, device.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    vi.stubEnv("PUSH_NOTIFICATIONS_ENABLED", "true");
    await emitBusinessNotification(
      db,
      {
        type: "PAYMENT_CONFIRMED",
        recipientUserId: first.id,
        bookingId: `${prefix}-booking`,
        paymentId: `${prefix}-payment`,
      },
      new InvalidTokenProvider(),
    );
    expect(
      await db.deviceRegistration.findUniqueOrThrow({ where: { id: device.id } }),
    ).toMatchObject({ isActive: false, revokedAt: expect.any(Date) });
    vi.stubEnv("PUSH_NOTIFICATIONS_ENABLED", "false");
  });

  it("uses database-backed fixed-window limits without retaining raw identities", async () => {
    await enforceRateLimit(db, `${prefix}-limit`, "private-phone", 2, 60);
    await enforceRateLimit(db, `${prefix}-limit`, "private-phone", 2, 60);
    await expect(
      enforceRateLimit(db, `${prefix}-limit`, "private-phone", 2, 60),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
    const bucket = await db.rateLimitBucket.findFirstOrThrow({
      where: { namespace: `${prefix}-limit` },
    });
    expect(bucket.keyHash).not.toContain("private-phone");
  });

  it("limits Admin analytics to assigned active zones", async () => {
    const role = await db.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
    const admin = await db.user.create({
      data: {
        name: `${prefix}-admin`,
        email: `${prefix}@example.test`,
        isStaff: true,
        accountType: "STAFF",
        roles: { create: { roleId: role.id } },
      },
    });
    const customer = await db.user.create({
      data: {
        name: `${prefix}-customer`,
        phone: `+9196${randomBytes(5).toString("hex").replace(/[a-f]/g, "5").slice(0, 8)}`,
        accountType: "CUSTOMER",
        customerProfile: { create: { fullName: prefix } },
      },
    });
    userIds.push(admin.id, customer.id);
    const zonePrefix = `P12${randomBytes(5).toString("hex").toUpperCase()}`;
    const visible = await db.zone.create({ data: { code: `${zonePrefix}A`, name: `${prefix} A` } });
    const hidden = await db.zone.create({ data: { code: `${zonePrefix}B`, name: `${prefix} B` } });
    zoneIds.push(visible.id, hidden.id);
    await db.userZone.create({ data: { userId: admin.id, zoneId: visible.id } });
    for (const [index, zoneId] of [visible.id, hidden.id].entries()) {
      const [sequence] = await db.$queryRaw<Array<{ number: bigint }>>`
        SELECT nextval('"BookingNumberSequence"') AS number
      `;
      const booking = await db.booking.create({
        data: {
          bookingNumber: `BST-${sequence.number.toString().padStart(8, "0")}`,
          customerUserId: customer.id,
          serviceZoneId: zoneId,
          sourceAddressId: `${prefix}-address`,
          addressSnapshot: {},
          subtotal: 100,
          total: 100,
          idempotencyKey: `${prefix}-${index}`,
          requestFingerprint: prefix,
        },
      });
      bookingIds.push(booking.id);
    }
    const result = await getOperationalAnalytics(db, admin.id, {});
    expect(result.scope).toBe("ASSIGNED_ACTIVE_ZONES");
    expect(result.commercial?.bookings).toBe(1);
    await expect(
      getOperationalAnalytics(db, admin.id, { zoneId: hidden.id }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
