import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { revokeMobileSession } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";

export const POST = withApiHandler("/api/v1/auth/mobile/logout", async (request) => {
  await revokeMobileSession(getPrisma(), request);
  return apiSuccess({ loggedOut: true });
});
