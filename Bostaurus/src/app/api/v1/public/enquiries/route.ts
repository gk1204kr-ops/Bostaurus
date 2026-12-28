import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { readJsonBody } from "@/server/api/body";
import { corsOptions, withCors } from "@/server/api/cors";
import { getPrisma } from "@/server/db/prisma";
import { submitPublicEnquiry } from "@/server/modules/cms/service";
import { enforceRateLimit, requestIdentity } from "@/server/security/rate-limit";

export const OPTIONS = async () => corsOptions();

export const POST = withApiHandler("/api/v1/public/enquiries", async (request) => {
  const db = getPrisma();
  await enforceRateLimit(db, "public-enquiry", requestIdentity(request), 10, 600);
  return withCors(apiSuccess(await submitPublicEnquiry(db, await readJsonBody(request)), { status: 201 }));
});
