import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { corsOptions, withCors } from "@/server/api/cors";
import { getPrisma } from "@/server/db/prisma";
import { trackPublicSampleOrBooking } from "@/server/modules/cms/service";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";

export const OPTIONS = async () => corsOptions();

export const GET = withApiHandler("/api/v1/public/track", async (request) => {
  const db = getPrisma();
  await enforceRateLimit(db, "public-track", requestIdentity(request), 30, 300);
  const params = new URL(request.url).searchParams;
  const code = params.get("code") ?? "";
  const email = params.get("email") ?? undefined;
  return withCors(apiSuccess(await trackPublicSampleOrBooking(db, code, email)));
});
