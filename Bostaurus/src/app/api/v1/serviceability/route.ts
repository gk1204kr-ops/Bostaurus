import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { corsOptions, withCors } from "@/server/api/cors";
import { getPrisma } from "@/server/db/prisma";
import { serviceability } from "@/server/modules/customer/service";

export const OPTIONS = async () => corsOptions();

export const GET = withApiHandler("/api/v1/serviceability", async (request) =>
  withCors(
    apiSuccess(
      await serviceability(getPrisma(), new URL(request.url).searchParams.get("postalCode") ?? ""),
    ),
  ),
);
