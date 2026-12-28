import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { listStaffShipments } from "@/server/modules/logistics/service";
import { shipmentOperationsQuerySchema } from "@/server/modules/operations/schemas";

export const GET = protectedRoute(
  "/api/v1/admin/shipments",
  "LOGISTICS:VIEW",
  async (request, actor) => {
    const query = parseInput(
      shipmentOperationsQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return apiSuccess(
      await listStaffShipments(
        getPrisma(),
        actor.id,
        query.page,
        query.pageSize,
        query.flow,
        query.status,
        query,
      ),
    );
  },
);
