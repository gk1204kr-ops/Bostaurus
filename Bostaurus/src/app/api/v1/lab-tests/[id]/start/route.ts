import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { startLabTest } from "@/server/modules/laboratory/service";
import { emitBusinessNotificationSafely } from "@/server/modules/notification/service";

export const POST = protectedRoute(
  "/api/v1/lab-tests/[id]/start",
  "LAB_TEST:START",
  async (request, actor, requestId) => {
    const db = getPrisma();
    const labTest = await startLabTest(db, actor.id, resourceId(request, 1), requestId);
    await emitBusinessNotificationSafely(db, {
      type: "LAB_TESTING_STARTED",
      recipientUserId: labTest.customer.id,
      bookingId: labTest.booking.id,
      labTestId: labTest.id,
    });
    return apiSuccess(labTest);
  },
);
