import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { listTests } from "@/server/modules/catalogue/service";
export const GET = withApiHandler("/api/v1/catalogue/tests", async (request) =>
  apiSuccess(
    await listTests(getPrisma(), null, Object.fromEntries(new URL(request.url).searchParams), true),
  ),
);
