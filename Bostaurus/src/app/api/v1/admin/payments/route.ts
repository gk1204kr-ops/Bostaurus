import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { pagination } from "@/server/api/route-input";
import { parseInput } from "@/server/api/validation";
import { getPrisma } from "@/server/db/prisma";
import { listStaffPayments } from "@/server/modules/payment/service";
import { z } from "zod";

const statusSchema = z.enum(["CREATED", "PENDING", "PAID", "FAILED"]);
export const GET = protectedRoute(
  "/api/v1/admin/payments",
  "PAYMENT:VIEW",
  async (request, actor) => {
    const { page, pageSize } = pagination(request);
    const raw = new URL(request.url).searchParams.get("status");
    const status = raw ? parseInput(statusSchema, raw) : undefined;
    return apiSuccess(await listStaffPayments(getPrisma(), actor.id, page, pageSize, status));
  },
);
