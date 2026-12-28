import { readJsonBody } from "@/server/api/body";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffShipment, updateStaffShipment } from "@/server/modules/logistics/service";
import { emitBusinessNotificationSafely } from "@/server/modules/notification/service";

export const GET = protectedRoute(
  "/api/v1/admin/shipments/[id]",
  "LOGISTICS:VIEW",
  async (request, actor) =>
    apiSuccess(await getStaffShipment(getPrisma(), actor.id, resourceId(request))),
);

export const PATCH = protectedRoute(
  "/api/v1/admin/shipments/[id]",
  "LOGISTICS:MANAGE",
  async (request, actor, requestId) => {
    const db = getPrisma();
    const shipment = await updateStaffShipment(
      db,
      actor.id,
      resourceId(request),
      await readJsonBody(request),
      requestId,
    );
    if (
      (shipment.status === "PICKUP_SCHEDULED" || shipment.status === "IN_TRANSIT") &&
      shipment.customer
    )
      await emitBusinessNotificationSafely(db, {
        type: shipment.status === "PICKUP_SCHEDULED" ? "PICKUP_SCHEDULED" : "SHIPMENT_IN_TRANSIT",
        recipientUserId: shipment.customer.id,
        bookingId: shipment.bookingId,
        shipmentId: shipment.id,
      });
    return apiSuccess(shipment);
  },
);
