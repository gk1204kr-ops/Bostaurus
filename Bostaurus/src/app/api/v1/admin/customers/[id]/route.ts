import { apiSuccess } from "@/server/api/response";
import { pagination, resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getOperationalCustomer } from "@/server/modules/operations/service";

export const GET = protectedRoute(
  "/api/v1/admin/customers/[id]",
  "BOOKING:VIEW",
  async (request, actor) => {
    const { page, pageSize } = pagination(request);
    return apiSuccess(
      await getOperationalCustomer(getPrisma(), actor.id, resourceId(request), page, pageSize),
    );
  },
);
