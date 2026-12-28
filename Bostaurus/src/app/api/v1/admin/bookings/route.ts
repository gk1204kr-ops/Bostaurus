import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { getPrisma } from "@/server/db/prisma";
import { bookingOperationsQuerySchema } from "@/server/modules/operations/schemas";
import { listOperationalBookings } from "@/server/modules/operations/service";

export const GET = protectedRoute(
  "/api/v1/admin/bookings",
  "BOOKING:VIEW",
  async (request, actor) => {
    const query = parseInput(
      bookingOperationsQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return apiSuccess(await listOperationalBookings(getPrisma(), actor.id, query));
  },
);
