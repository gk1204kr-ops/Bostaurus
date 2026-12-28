import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { customerOperationsQuerySchema } from "@/server/modules/operations/schemas";
import { listOperationalCustomers } from "@/server/modules/operations/service";

export const GET = protectedRoute(
  "/api/v1/admin/customers",
  "BOOKING:VIEW",
  async (request, actor) => {
    const query = parseInput(
      customerOperationsQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return apiSuccess(await listOperationalCustomers(getPrisma(), actor.id, query));
  },
);
