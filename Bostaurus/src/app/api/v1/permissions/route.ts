import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
export const GET = protectedRoute("/api/v1/permissions", "PERMISSION:VIEW", async () =>
  apiSuccess(
    await getPrisma().permission.findMany({
      select: { id: true, code: true },
      orderBy: { code: "asc" },
    }),
  ),
);
