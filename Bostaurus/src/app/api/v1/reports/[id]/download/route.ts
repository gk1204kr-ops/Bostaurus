import { NextResponse } from "next/server";
import { withApiHandler } from "@/server/api/handler";
import { resourceId } from "@/server/api/route-input";
import { requireCustomer } from "@/server/auth/customer";
import { getPrisma } from "@/server/db/prisma";
import { getCustomerReportFile } from "@/server/modules/reporting/service";
import { enforceRateLimit } from "@/server/security/rate-limit";

export const GET = withApiHandler("/api/v1/reports/[id]/download", async (request, requestId) => {
  const db = getPrisma();
  const customer = await requireCustomer(db, request);
  await enforceRateLimit(db, "report-download", customer.id, 30, 10 * 60);
  const dispositionParam = new URL(request.url).searchParams.get("disposition");
  const isInline =
    dispositionParam === "inline" ||
    new URL(request.url).searchParams.get("preview") === "1";
  const file = await getCustomerReportFile(db, customer.id, resourceId(request, 1), requestId);
  return new NextResponse(Buffer.from(file.bytes), {
    headers: {
      "content-type": file.mimeType,
      "content-disposition": `${isInline ? "inline" : "attachment"}; filename="${file.filename}"`,
      "content-length": String(file.bytes.byteLength),
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
      "cross-origin-resource-policy": "same-origin",
    },
  });
});
