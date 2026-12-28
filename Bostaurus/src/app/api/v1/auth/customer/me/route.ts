import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
export const GET = withApiHandler("/api/v1/auth/customer/me", async (request) =>
  apiSuccess(await requireCustomer(getPrisma(), request)),
);
