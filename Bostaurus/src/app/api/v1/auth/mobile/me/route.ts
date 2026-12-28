import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { currentMobilePrincipal } from "@/server/auth/mobile";
import { getPrisma } from "@/server/db/prisma";

export const GET = withApiHandler("/api/v1/auth/mobile/me", async (request) =>
  apiSuccess(await currentMobilePrincipal(getPrisma(), request)),
);
