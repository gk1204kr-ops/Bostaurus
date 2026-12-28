import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { getTest } from "@/server/modules/catalogue/service";
import { resourceId } from "@/server/api/route-input";
export const GET = withApiHandler("/api/v1/catalogue/tests/[id]", async (request) =>
  apiSuccess(await getTest(getPrisma(), null, resourceId(request), true)),
);
