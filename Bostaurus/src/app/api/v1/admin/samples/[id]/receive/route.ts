import { readJsonBody } from "@/server/api/body";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { receiveSample } from "@/server/modules/logistics/service";
import { emitBusinessNotificationSafely } from "@/server/modules/notification/service";

export const POST = protectedRoute(
  "/api/v1/admin/samples/[id]/receive",
  "SAMPLE:INTAKE",
  async (request, actor, requestId) => {
    const db = getPrisma();
    const sample = await receiveSample(
      db,
      actor.id,
      resourceId(request, 1),
      await readJsonBody(request),
      requestId,
    );
    if (sample.customer)
      await emitBusinessNotificationSafely(db, {
        type: "SAMPLE_RECEIVED",
        recipientUserId: sample.customer.id,
        bookingId: sample.bookingId,
        sampleId: sample.id,
      });
    return apiSuccess(sample);
  },
);
