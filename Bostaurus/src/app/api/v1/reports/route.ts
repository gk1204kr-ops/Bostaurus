import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { parseInput } from "@/server/api/validation";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { customerReportQuerySchema } from "@/server/modules/reporting/schemas";
import { listCustomerReports } from "@/server/modules/reporting/service";

export const GET = withApiHandler("/api/v1/reports", async (request) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  const query = parseInput(
    customerReportQuerySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );
  return apiSuccess(await listCustomerReports(db, customer.id, query));
});
