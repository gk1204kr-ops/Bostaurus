import { z } from "zod";
import { protectedRoute } from "@/server/auth/http";
import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { getPrisma } from "@/server/db/prisma";
import { readJsonBody } from "@/server/api/body";
import { resourceId } from "@/server/api/route-input";
import * as catalogue from "@/server/modules/catalogue/service";

const activeSchema = z.strictObject({ isActive: z.boolean() });

export const PATCH = protectedRoute(
  "/api/v1/admin/catalogue/sample-types/[id]/active",
  "CATALOGUE:UPDATE",
  async (request, actor, requestId) => {
    const body = parseInput(activeSchema, await readJsonBody(request));
    return apiSuccess(
      await catalogue.setSampleTypeActive(
        getPrisma(),
        actor.id,
        resourceId(request, 1),
        body.isActive,
        requestId,
      ),
    );
  },
);
