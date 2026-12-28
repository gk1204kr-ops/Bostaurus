import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { pagination } from "@/server/api/route-input";
import { parseInput } from "@/server/api/validation";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { bookingStatusSchema } from "@/server/modules/booking/schemas";
import { createBooking, listCustomerBookings } from "@/server/modules/booking/service";
import { emitBusinessNotificationSafely } from "@/server/modules/notification/service";

export const GET = withApiHandler("/api/v1/bookings", async (request) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  const { page, pageSize } = pagination(request);
  const rawStatus = new URL(request.url).searchParams.get("status");
  const status = rawStatus ? parseInput(bookingStatusSchema, rawStatus) : undefined;
  return apiSuccess(await listCustomerBookings(db, customer.id, page, pageSize, status));
});

export const POST = withApiHandler("/api/v1/bookings", async (request, requestId) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  const created = await createBooking(
    db,
    customer.id,
    await readJsonBody(request),
    request.headers.get("idempotency-key"),
    requestId,
  );
  await emitBusinessNotificationSafely(db, {
    type: "BOOKING_CREATED",
    recipientUserId: customer.id,
    bookingId: created.id,
    bookingNumber: created.bookingNumber,
  });
  return apiSuccess(created, { status: 201 });
});
