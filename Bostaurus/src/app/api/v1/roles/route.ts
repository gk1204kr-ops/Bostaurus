import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
export const GET = protectedRoute("/api/v1/roles", "ROLE:VIEW", async () =>
  apiSuccess(
    await getPrisma().role.findMany({ select: { id: true, code: true }, orderBy: { code: "asc" } }),
  ),
);
