import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { corsOptions, withCors } from "@/server/api/cors";
import { resourceId } from "@/server/api/route-input";
import { getPrisma } from "@/server/db/prisma";
import { getPublicNewsBySlug } from "@/server/modules/cms/service";

export const OPTIONS = async () => corsOptions();

export const GET = withApiHandler("/api/v1/public/news/[slug]", async (request) =>
  withCors(apiSuccess(await getPublicNewsBySlug(getPrisma(), resourceId(request)))),
);
