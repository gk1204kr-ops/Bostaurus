import { readJsonBody } from "@/server/api/body";
import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { createOwnCourierShipment } from "@/server/modules/logistics/service";

export const POST = withApiHandler(
  "/api/v1/bookings/[id]/logistics/own-courier",
  async (request, requestId) => {
    const db = getPrisma();
    const customer = await requireCustomer(db, request);
    return apiSuccess(
      await createOwnCourierShipment(
        db,
        customer.id,
        resourceId(request, 2),
        await readJsonBody(request),
        requestId,
      ),
      { status: 201 },
    );
  },
);
