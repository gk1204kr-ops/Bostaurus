import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
export const GET = protectedRoute("/api/v1/auth/me", "DASHBOARD:VIEW", async (_request, actor) =>
  apiSuccess(actor),
);
