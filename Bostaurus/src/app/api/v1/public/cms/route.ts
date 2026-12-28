import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { corsOptions, withCors } from "@/server/api/cors";
import { getPrisma } from "@/server/db/prisma";
import { getPublicCmsBundle } from "@/server/modules/cms/service";

export const OPTIONS = async () => corsOptions();

export const GET = withApiHandler("/api/v1/public/cms", async (request) => {
  const surface = new URL(request.url).searchParams.get("surface") ?? undefined;
  const response = withCors(apiSuccess(await getPublicCmsBundle(getPrisma(), surface)));
  response.headers.set("cache-control", "no-store");
  return response;
});
