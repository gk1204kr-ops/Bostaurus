import "server-only";
import { Prisma, type PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { authorize } from "@/server/authorization/policy";
import { loadAccess } from "@/server/auth/access";
import { idempotencyKeySchema } from "@/server/modules/booking/schemas";
import { z } from "zod";
import { paymentProvider, type PaymentProvider, type ProviderPayment } from "./provider";

const emptyBody = z.object({}).strict();
const verifyBody = z
  .object({
    providerOrderId: z.string().min(1).max(128),
    providerPaymentId: z.string().min(1).max(128),
    signature: z.string().regex(/^[a-fA-F0-9]{64}$/),
  })
  .strict();
const webhookEnvelope = z
  .object({
    event: z.string().max(80),
  })
  .passthrough();
const webhookBody = z
  .object({
    event: z.string().max(80),
    payload: z
      .object({
        payment: z
          .object({
            entity: z
              .object({
                id: z.string().min(1).max(128),
                order_id: z.string().min(1).max(128),
              })
              .passthrough(),
          })
          .passthrough(),
      })
      .passthrough(),
  })
  .passthrough();

const paymentInclude = {
  booking: { include: { serviceZone: true, customer: { include: { customerProfile: true } } } },
} satisfies Prisma.PaymentInclude;
type PaymentRecord = Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>;

function amountMinor(amount: Prisma.Decimal) {
  const cents = amount.mul(100).toNumber();
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new AppError("PAYMENT_NOT_PAYABLE");
  return cents;
}

function dto(payment: PaymentRecord, includeCustomer = false) {
  const exception =
    (payment.failureCode?.startsWith("EXCEPTION_") ?? false) ||
    (payment.status === "CREATED" && Date.now() - payment.createdAt.getTime() > 15 * 60 * 1000) ||
    !payment.amount.equals(payment.booking.total) ||
    payment.currency !== payment.booking.currency ||
    (payment.status === "PAID" &&
      ["AWAITING_PAYMENT", "CANCELLED", "EXPIRED"].includes(payment.booking.status));
  return {
    id: payment.id,
    bookingId: payment.bookingId,
    bookingNumber: payment.booking.bookingNumber,
    bookingStatus: payment.booking.status,
    provider: payment.provider,
    providerOrderId: payment.providerOrderId,
    providerPaymentId: payment.providerPaymentId,
    amount: payment.amount.toFixed(2),
    amountMinor: amountMinor(payment.amount),
    currency: payment.currency,
    status: payment.status,
    failureCode: payment.failureCode,
    failureReason: payment.failureReason,
    exception,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    verifiedAt: payment.verifiedAt,
    zone: {
      id: payment.booking.serviceZone.id,
      code: payment.booking.serviceZone.code,
      name: payment.booking.serviceZone.name,
    },
    ...(includeCustomer
      ? {
          customer: {
            id: payment.booking.customer.id,
            phone: payment.booking.customer.phone,
            fullName:
              payment.booking.customer.customerProfile?.fullName ?? payment.booking.customer.name,
          },
        }
      : {}),
  };
}

function checkout(payment: PaymentRecord, provider: PaymentProvider) {
  return {
    payment: dto(payment),
    checkout:
      payment.status === "PENDING" && payment.providerOrderId
        ? {
            key: provider.publicKey,
            orderId: payment.providerOrderId,
            amountMinor: amountMinor(payment.amount),
            currency: payment.currency,
          }
        : null,
  };
}

function validProviderPayment(payment: PaymentRecord, result: ProviderPayment) {
  return (
    result.id &&
    result.orderId === payment.providerOrderId &&
    result.amountMinor === amountMinor(payment.amount) &&
    result.currency === payment.currency
  );
}

type EventReceipt = { id: string; type: string };
async function lockBooking(tx: Prisma.TransactionClient, bookingId: string) {
  await tx.$lock(`payment-booking:${bookingId}`);
}

async function recordEvent(
  tx: Prisma.TransactionClient,
  provider: PaymentProvider,
  event: EventReceipt | undefined,
  paymentId: string | null,
  outcome: string,
) {
  if (!event) return;
  await tx.paymentEvent.create({
    data: {
      provider: provider.kind,
      providerEventId: event.id,
      paymentId,
      eventType: event.type,
      outcome,
    },
  });
}

export async function createPaymentOrder(
  db: PrismaClient,
  customerId: string,
  bookingId: string,
  rawBody: unknown,
  rawKey: string | null,
  requestId: string,
  provider = paymentProvider(),
) {
  parseInput(emptyBody, rawBody);
  const key = parseInput(idempotencyKeySchema, rawKey);
  const reserved = await db.$transaction(
    async (tx) => {
      await lockBooking(tx, bookingId);
      const booking = await tx.booking.findFirst({
        where: { id: bookingId, customerUserId: customerId },
      });
      if (!booking) throw new AppError("NOT_FOUND");
      const prior = await tx.payment.findUnique({
        where: { bookingId_idempotencyKey: { bookingId, idempotencyKey: key } },
        include: paymentInclude,
      });
      if (prior) return { payment: prior, create: false };
      if (booking.status !== "AWAITING_PAYMENT") throw new AppError("PAYMENT_NOT_PAYABLE");
      if (booking.currency !== "INR") throw new AppError("PAYMENT_NOT_PAYABLE");
      amountMinor(booking.total);
      const active = await tx.payment.findFirst({
        where: { bookingId, status: { in: ["CREATED", "PENDING"] } },
        include: paymentInclude,
        orderBy: { createdAt: "desc" },
      });
      if (active) return { payment: active, create: false };
      const payment = await tx.payment.create({
        data: {
          bookingId,
          customerUserId: customerId,
          provider: provider.kind,
          amount: booking.total,
          currency: booking.currency,
          idempotencyKey: key,
        },
        include: paymentInclude,
      });
      await tx.auditLog.create({
        data: {
          actorUserId: customerId,
          action: "PAYMENT_ATTEMPT_CREATED",
          resourceType: "Payment",
          resourceId: payment.id,
          zoneId: booking.serviceZoneId,
          requestId,
        },
      });
      return { payment, create: true };
    },
    { maxWait: 30000, timeout: 30000 },
  );
  if (!reserved.create) {
    if (reserved.payment.provider !== provider.kind)
      throw new AppError("PAYMENT_PROVIDER_UNAVAILABLE");
    if (reserved.payment.status === "CREATED") throw new AppError("PAYMENT_ORDER_PENDING");
    return checkout(reserved.payment, provider);
  }
  let order: Awaited<ReturnType<PaymentProvider["createOrder"]>>;
  try {
    order = await provider.createOrder({
      amountMinor: amountMinor(reserved.payment.amount),
      currency: reserved.payment.currency,
      receipt: reserved.payment.id,
    });
  } catch {
    // The provider may have created an order before a transport failure. Keep the local
    // reservation visible for manual reconciliation; never issue another order blindly.
    throw new AppError("PAYMENT_PROVIDER_UNAVAILABLE");
  }
  if (
    order.amountMinor !== amountMinor(reserved.payment.amount) ||
    order.currency !== reserved.payment.currency ||
    !order.id
  ) {
    await db.payment.update({
      where: { id: reserved.payment.id },
      data: {
        providerOrderId: order.id || null,
        failureCode: "EXCEPTION_ORDER_MISMATCH",
      },
    });
    throw new AppError("PAYMENT_INVALID_RESULT");
  }
  const saved = await db.payment.update({
    where: { id: reserved.payment.id },
    data: { providerOrderId: order.id, status: "PENDING" },
    include: paymentInclude,
  });
  return checkout(saved, provider);
}

export async function listCustomerPayments(
  db: PrismaClient,
  customerId: string,
  bookingId: string,
) {
  const booking = await db.booking.findFirst({
    where: { id: bookingId, customerUserId: customerId },
  });
  if (!booking) throw new AppError("NOT_FOUND");
  const payments = await db.payment.findMany({
    where: { bookingId },
    include: paymentInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return payments.map((payment) => dto(payment));
}

async function applyCaptured(
  db: PrismaClient,
  paymentId: string,
  result: ProviderPayment,
  requestId: string,
  provider: PaymentProvider,
  event?: EventReceipt,
) {
  const current = await db.payment.findUnique({ where: { id: paymentId } });
  if (!current) throw new AppError("NOT_FOUND");
  return db.$transaction(
    async (tx) => {
      await lockBooking(tx, current.bookingId);
      if (
        event &&
        (await tx.paymentEvent.findUnique({
          where: {
            provider_providerEventId: { provider: provider.kind, providerEventId: event.id },
          },
        }))
      )
        return { duplicate: true };
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: paymentInclude,
      });
      if (payment.status === "PAID") {
        if (payment.providerPaymentId !== result.id) {
          const flagged = await tx.payment.update({
            where: { id: payment.id },
            data: { failureCode: "EXCEPTION_DUPLICATE_CAPTURE" },
            include: paymentInclude,
          });
          await recordEvent(tx, provider, event, payment.id, "EXCEPTION_DUPLICATE_CAPTURE");
          return { payment: dto(flagged), duplicate: false };
        }
        await recordEvent(tx, provider, event, payment.id, "ALREADY_APPLIED");
        return { payment: dto(payment), duplicate: true };
      }
      if (!validProviderPayment(payment, result)) {
        throw new AppError("PAYMENT_INVALID_RESULT");
      }
      const otherPaid = await tx.payment.findFirst({
        where: {
          bookingId: payment.bookingId,
          status: "PAID",
          id: { not: payment.id },
        },
      });
      if (payment.booking.status !== "AWAITING_PAYMENT" || otherPaid) {
        const flagged = await tx.payment.update({
          where: { id: payment.id },
          data: {
            providerPaymentId: result.id,
            verifiedAt: new Date(),
            failureCode: "EXCEPTION_LATE_OR_DUPLICATE_CAPTURE",
          },
          include: paymentInclude,
        });
        await recordEvent(tx, provider, event, payment.id, "EXCEPTION_CAPTURE");
        return { payment: dto(flagged), duplicate: false };
      }
      const now = new Date();
      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { status: "CONFIRMED", confirmedAt: now },
      });
      const paid = await tx.payment.update({
        where: { id: payment.id },
        data: {
          providerPaymentId: result.id,
          status: "PAID",
          failureCode: null,
          failureReason: null,
          verifiedAt: now,
        },
        include: paymentInclude,
      });
      await tx.auditLog.createMany({
        data: [
          {
            actorUserId: payment.customerUserId,
            action: "PAYMENT_VERIFIED",
            resourceType: "Payment",
            resourceId: payment.id,
            zoneId: payment.booking.serviceZoneId,
            requestId,
          },
          {
            actorUserId: payment.customerUserId,
            action: "BOOKING_CONFIRMED",
            resourceType: "Booking",
            resourceId: payment.bookingId,
            zoneId: payment.booking.serviceZoneId,
            requestId,
          },
        ],
      });
      await recordEvent(tx, provider, event, payment.id, "APPLIED");
      return { payment: dto(paid), duplicate: false };
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

async function applyFailed(
  db: PrismaClient,
  paymentId: string,
  result: ProviderPayment,
  requestId: string,
  provider: PaymentProvider,
  event?: EventReceipt,
) {
  const current = await db.payment.findUnique({ where: { id: paymentId } });
  if (!current) throw new AppError("NOT_FOUND");
  return db.$transaction(
    async (tx) => {
      await lockBooking(tx, current.bookingId);
      if (
        event &&
        (await tx.paymentEvent.findUnique({
          where: {
            provider_providerEventId: { provider: provider.kind, providerEventId: event.id },
          },
        }))
      )
        return { duplicate: true };
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: paymentInclude,
      });
      if (!validProviderPayment(payment, result)) throw new AppError("PAYMENT_INVALID_RESULT");
      if (payment.status === "PAID") {
        await recordEvent(tx, provider, event, payment.id, "IGNORED_AFTER_PAID");
        return { payment: dto(payment), duplicate: false };
      }
      if (payment.status === "FAILED") {
        await recordEvent(tx, provider, event, payment.id, "ALREADY_FAILED");
        return { payment: dto(payment), duplicate: true };
      }
      const failed = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          providerPaymentId: result.id,
          failureCode: "PROVIDER_FAILED",
          failureReason: "The payment provider reported a failed attempt.",
        },
        include: paymentInclude,
      });
      await tx.auditLog.create({
        data: {
          actorUserId: payment.customerUserId,
          action: "PAYMENT_FAILED",
          resourceType: "Payment",
          resourceId: payment.id,
          zoneId: payment.booking.serviceZoneId,
          requestId,
        },
      });
      await recordEvent(tx, provider, event, payment.id, "APPLIED");
      return { payment: dto(failed), duplicate: false };
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

export async function verifyCustomerPayment(
  db: PrismaClient,
  customerId: string,
  paymentId: string,
  raw: unknown,
  requestId: string,
  provider = paymentProvider(),
) {
  const input = parseInput(verifyBody, raw);
  const payment = await db.payment.findFirst({
    where: { id: paymentId, customerUserId: customerId },
    include: paymentInclude,
  });
  if (!payment) throw new AppError("NOT_FOUND");
  if (
    payment.provider !== provider.kind ||
    !payment.providerOrderId ||
    input.providerOrderId !== payment.providerOrderId ||
    !provider.verifyCheckout(payment.providerOrderId, input.providerPaymentId, input.signature)
  )
    throw new AppError("PAYMENT_INVALID_RESULT");
  if (payment.status === "PAID" && payment.providerPaymentId === input.providerPaymentId)
    return dto(payment);
  const result = await provider.fetchPayment(input.providerPaymentId);
  if (!validProviderPayment(payment, result)) {
    if (payment.status !== "PAID")
      await db.payment.update({
        where: { id: payment.id },
        data: { failureCode: "EXCEPTION_AMOUNT_OR_ORDER_MISMATCH" },
      });
    throw new AppError("PAYMENT_INVALID_RESULT");
  }
  if (result.status === "captured") {
    const applied = await applyCaptured(db, payment.id, result, requestId, provider);
    if (!applied.payment) throw new AppError("CONFLICT");
    return applied.payment;
  }
  if (result.status === "failed") {
    const applied = await applyFailed(db, payment.id, result, requestId, provider);
    if (!applied.payment) throw new AppError("CONFLICT");
    return applied.payment;
  }
  return dto(payment); // Authorized is not yet captured; booking remains awaiting payment.
}

export async function handlePaymentWebhook(
  db: PrismaClient,
  raw: Uint8Array,
  signature: string,
  eventId: string,
  requestId: string,
  provider = paymentProvider(),
) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(eventId) || !provider.verifyWebhook(raw, signature))
    throw new AppError("PAYMENT_INVALID_SIGNATURE");
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(raw).toString("utf8"));
  } catch {
    throw new AppError("VALIDATION_ERROR");
  }
  const envelope = parseInput(webhookEnvelope, decoded);
  const event = { id: eventId, type: envelope.event };
  if (!(["payment.captured", "payment.failed"] as string[]).includes(envelope.event))
    return { accepted: true, ignored: true };
  const body = parseInput(webhookBody, decoded);
  const reference = body.payload.payment.entity;
  const payment = await db.payment.findUnique({
    where: { providerOrderId: reference.order_id },
    include: paymentInclude,
  });
  if (!payment || payment.provider !== provider.kind) {
    await db.paymentEvent.createMany({
      data: [
        {
          provider: provider.kind,
          providerEventId: event.id,
          eventType: event.type,
          outcome: "UNMATCHED",
        },
      ],
      skipDuplicates: true,
    });
    return { accepted: true, unmatched: true };
  }
  const result = await provider.fetchPayment(reference.id);
  if (!validProviderPayment(payment, result)) {
    if (payment.status !== "PAID")
      await db.payment.update({
        where: { id: payment.id },
        data: { failureCode: "EXCEPTION_AMOUNT_OR_ORDER_MISMATCH" },
      });
    throw new AppError("PAYMENT_INVALID_RESULT");
  }
  if (result.status === "captured") {
    await applyCaptured(db, payment.id, result, requestId, provider, event);
  } else if (result.status === "failed") {
    await applyFailed(db, payment.id, result, requestId, provider, event);
  } else {
    await db.paymentEvent.createMany({
      data: [
        {
          provider: provider.kind,
          providerEventId: event.id,
          paymentId: payment.id,
          eventType: event.type,
          outcome: "PENDING",
        },
      ],
      skipDuplicates: true,
    });
  }
  return {
    accepted: true,
    ...(result.status === "captured"
      ? {
          notification: {
            recipientUserId: payment.customerUserId,
            bookingId: payment.bookingId,
            paymentId: payment.id,
          },
        }
      : {}),
  };
}

async function staffScope(db: PrismaClient, staffId: string) {
  const actor = await loadAccess(db, staffId);
  authorize(actor, "PAYMENT:VIEW");
  return actor!;
}

export async function listStaffPayments(
  db: PrismaClient,
  staffId: string,
  page: number,
  pageSize: number,
  status?: "CREATED" | "PENDING" | "PAID" | "FAILED",
) {
  const actor = await staffScope(db, staffId);
  const where = {
    ...(actor.globalZoneAccess
      ? {}
      : { booking: { serviceZoneId: { in: actor.zones.map((zone) => zone.id) } } }),
    ...(status ? { status } : {}),
  };
  const [payments, total] = await db.$transaction([
    db.payment.findMany({
      where,
      include: paymentInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.payment.count({ where }),
  ]);
  return {
    items: payments.map((payment) => dto(payment, true)),
    pagination: { page, pageSize, total },
  };
}

export async function getStaffPayment(db: PrismaClient, staffId: string, paymentId: string) {
  const actor = await staffScope(db, staffId);
  const payment = await db.payment.findFirst({
    where: {
      id: paymentId,
      ...(actor.globalZoneAccess
        ? {}
        : { booking: { serviceZoneId: { in: actor.zones.map((zone) => zone.id) } } }),
    },
    include: paymentInclude,
  });
  if (!payment) throw new AppError("NOT_FOUND");
  return dto(payment, true);
}
