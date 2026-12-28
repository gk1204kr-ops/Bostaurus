import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { getPrisma } from "@/server/db/prisma";
import { listCategories } from "@/server/modules/catalogue/service";
export const GET = withApiHandler("/api/v1/catalogue/categories", async (request) =>
  apiSuccess(
    await listCategories(
      getPrisma(),
      null,
      Object.fromEntries(new URL(request.url).searchParams),
      true,
    ),
  ),
);
