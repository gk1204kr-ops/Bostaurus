import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { AppError } from "@/server/api/errors";
import { getPrisma } from "@/server/db/prisma";

export const GET = withApiHandler("/api/v1/health/ready", async () => {
  try {
    await getPrisma().$ping();
  } catch {
    throw new AppError("SERVICE_UNAVAILABLE");
  }
  return apiSuccess({ status: "ready", service: "bostaurus-api" });
});
