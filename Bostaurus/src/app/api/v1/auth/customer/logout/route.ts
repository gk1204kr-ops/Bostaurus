import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { revokeCustomerSession } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
export const POST = withApiHandler("/api/v1/auth/customer/logout", async (request) => {
  await revokeCustomerSession(getPrisma(), request);
  return apiSuccess({ loggedOut: true });
});
