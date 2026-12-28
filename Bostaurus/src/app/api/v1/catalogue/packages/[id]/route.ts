import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { getPackage } from "@/server/modules/catalogue/service";
import { resourceId } from "@/server/api/route-input";
export const GET = withApiHandler("/api/v1/catalogue/packages/[id]", async (request) =>
  apiSuccess(await getPackage(getPrisma(), null, resourceId(request), true)),
);
