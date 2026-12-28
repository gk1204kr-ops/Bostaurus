import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { operationalConfig } from "@/server/config";
import { deviceRegistrationSchema, notificationPageSchema } from "./schemas";
import { getPushProvider, isInvalidPushToken, pushFailureCode, type PushProvider } from "./push";

const notificationSelect = {
  id: true,
  type: true,
  title: true,
  body: true,
  metadata: true,
  readAt: true,
  createdAt: true,
} as const;

export async function listNotifications(db: PrismaClient, userId: string, raw: unknown) {
  const query = parseInput(notificationPageSchema, raw);
  const where = { recipientUserId: userId, ...(query.unreadOnly ? { readAt: null } : {}) };
  const [items, total, unread] = await db.$transaction([
    db.notification.findMany({
      where,
      select: notificationSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.notification.count({ where }),
    db.notification.count({ where: { recipientUserId: userId, readAt: null } }),
  ]);
  return { items, page: query.page, pageSize: query.pageSize, total, unread };
}

export async function markNotificationRead(db: PrismaClient, userId: string, id: string) {
  const changed = await db.notification.updateMany({
    where: { id, recipientUserId: userId },
    data: { readAt: new Date() },
  });
  if (!changed.count) throw new AppError("NOT_FOUND");
  return db.notification.findFirstOrThrow({
    where: { id, recipientUserId: userId },
    select: notificationSelect,
  });
}

export async function markAllNotificationsRead(db: PrismaClient, userId: string) {
  const result = await db.notification.updateMany({
    where: { recipientUserId: userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updated: result.count };
}

export async function registerDevice(db: PrismaClient, userId: string, raw: unknown) {
  const input = parseInput(deviceRegistrationSchema, raw);
  return db.$transaction(async (tx) => {
    await tx.$lock(`device-token:${input.token}`);
    const current = await tx.deviceRegistration.findUnique({ where: { token: input.token } });
    if (current?.isActive && current.userId !== userId) throw new AppError("CONFLICT");
    return tx.deviceRegistration.upsert({
      where: { token: input.token },
      create: { userId, token: input.token, platform: input.platform },
      update: {
        userId,
        platform: input.platform,
        isActive: true,
        revokedAt: null,
        lastSeenAt: new Date(),
      },
      select: { id: true, platform: true, isActive: true, lastSeenAt: true },
    });
  });
}

export async function revokeDevice(db: PrismaClient, userId: string, id: string) {
  const result = await db.deviceRegistration.updateMany({
    where: { id, userId, isActive: true },
    data: { isActive: false, revokedAt: new Date() },
  });
  if (!result.count) throw new AppError("NOT_FOUND");
  return { revoked: true };
}

type BusinessNotification =
  | { type: "BOOKING_CREATED"; recipientUserId: string; bookingId: string; bookingNumber: string }
  | { type: "PAYMENT_CONFIRMED"; recipientUserId: string; bookingId: string; paymentId: string }
  | { type: "PICKUP_SCHEDULED"; recipientUserId: string; bookingId: string; shipmentId: string }
  | { type: "SHIPMENT_IN_TRANSIT"; recipientUserId: string; bookingId: string; shipmentId: string }
  | {
      type: "SAMPLE_RECEIVED" | "SAMPLE_ACCEPTED" | "SAMPLE_REJECTED";
      recipientUserId: string;
      bookingId: string;
      sampleId: string;
    }
  | { type: "LAB_TESTING_STARTED"; recipientUserId: string; bookingId: string; labTestId: string }
  | {
      type: "REPORT_PUBLISHED";
      recipientUserId: string;
      reportId: string;
      reportNumber: string;
      version: number;
    };

function mapped(event: BusinessNotification) {
  switch (event.type) {
    case "BOOKING_CREATED":
      return {
        title: "Booking created",
        body: `Booking ${event.bookingNumber} is awaiting payment.`,
        path: `/bookings/${event.bookingId}`,
        key: event.bookingId,
      };
    case "PAYMENT_CONFIRMED":
      return {
        title: "Payment confirmed",
        body: "Your booking payment was confirmed.",
        path: `/bookings/${event.bookingId}`,
        key: event.paymentId,
      };
    case "PICKUP_SCHEDULED":
      return {
        title: "Pickup scheduled",
        body: "Your sample pickup has been scheduled.",
        path: `/bookings/${event.bookingId}`,
        key: event.shipmentId,
      };
    case "SHIPMENT_IN_TRANSIT":
      return {
        title: "Sample in transit",
        body: "Your sample shipment is on its way to the lab.",
        path: `/bookings/${event.bookingId}`,
        key: event.shipmentId,
      };
    case "SAMPLE_RECEIVED":
      return {
        title: "Sample received",
        body: "The laboratory received your sample.",
        path: `/bookings/${event.bookingId}`,
        key: event.sampleId,
      };
    case "SAMPLE_ACCEPTED":
      return {
        title: "Sample accepted",
        body: "Your sample passed intake checks.",
        path: `/bookings/${event.bookingId}`,
        key: event.sampleId,
      };
    case "SAMPLE_REJECTED":
      return {
        title: "Sample rejected",
        body: "Your sample could not be accepted. Open the booking for details.",
        path: `/bookings/${event.bookingId}`,
        key: event.sampleId,
      };
    case "LAB_TESTING_STARTED":
      return {
        title: "Testing started",
        body: "Laboratory testing has started for your sample.",
        path: `/bookings/${event.bookingId}`,
        key: event.labTestId,
      };
    case "REPORT_PUBLISHED":
      return {
        title: "Report ready",
        body: `Report ${event.reportNumber} is ready to view.`,
        path: `/reports/${event.reportId}`,
        key: `${event.reportId}:${event.version}`,
      };
  }
}

export async function emitBusinessNotification(
  db: PrismaClient,
  event: BusinessNotification,
  provider: PushProvider = getPushProvider(),
) {
  const config = operationalConfig();
  if (!config.notifications.inAppEnabled) return null;
  const content = mapped(event);
  let notification;
  try {
    notification = await db.notification.create({
      data: {
        recipientUserId: event.recipientUserId,
        type: event.type,
        title: content.title,
        body: content.body,
        metadata: { path: content.path } satisfies Prisma.InputJsonValue,
        dedupeKey: `${event.type}:${content.key}`,
        deliveries: {
          create: {
            channel: "IN_APP",
            status: "SENT",
            deliveredAt: new Date(),
            attemptedAt: new Date(),
          },
        },
      },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
      return null;
    throw error;
  }
  if (!config.notifications.pushEnabled) return notification;
  const devices = await db.deviceRegistration.findMany({
    where: { userId: event.recipientUserId, isActive: true },
  });
  await Promise.all(
    devices.map(async (device) => {
      const delivery = await db.notificationDelivery.create({
        data: {
          notificationId: notification.id,
          deviceRegistrationId: device.id,
          channel: "PUSH",
          attemptedAt: new Date(),
        },
      });
      try {
        const providerMessageId = await provider.send({
          token: device.token,
          title: content.title,
          body: content.body,
          data: { path: content.path, notificationId: notification.id },
        });
        await db.notificationDelivery.update({
          where: { id: delivery.id },
          data: { status: "SENT", deliveredAt: new Date(), providerMessageId },
        });
      } catch (error) {
        const failureCode = pushFailureCode(error);
        await db.notificationDelivery.update({
          where: { id: delivery.id },
          data: { status: "FAILED", failureCode },
        });
        if (isInvalidPushToken(failureCode))
          await db.deviceRegistration.update({
            where: { id: device.id },
            data: { isActive: false, revokedAt: new Date() },
          });
      }
    }),
  );
  return notification;
}

export async function emitBusinessNotificationSafely(
  db: PrismaClient,
  event: BusinessNotification,
) {
  try {
    return await emitBusinessNotification(db, event);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "notification.emit.failed",
        errorType: error instanceof Error ? error.name : "UnknownError",
      }),
    );
    return null;
  }
}
