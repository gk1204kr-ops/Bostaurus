import { NextResponse } from "next/server";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { getStaffReportFile } from "@/server/modules/reporting/service";
import { enforceRateLimit } from "@/server/security/rate-limit";

export const GET = protectedRoute(
  "/api/v1/admin/reports/[id]/download",
  "REPORT:VIEW",
  async (request, actor) => {
    const db = getPrisma();
    await enforceRateLimit(db, "staff-report-download", actor.id, 60, 10 * 60);
    const searchParams = new URL(request.url).searchParams;
    const versionId = searchParams.get("versionId") || undefined;
    const asAttachment =
      searchParams.get("download") === "1" || searchParams.get("disposition") === "attachment";
    const file = await getStaffReportFile(db, actor.id, resourceId(request, 1), versionId);
    return new NextResponse(Buffer.from(file.bytes), {
      headers: {
        "content-type": file.mimeType,
        "content-disposition": `${asAttachment ? "attachment" : "inline"}; filename="${file.filename}"`,
        "content-length": String(file.bytes.byteLength),
        "x-content-type-options": "nosniff",
        "cache-control": "private, no-store",
        "cross-origin-resource-policy": "same-origin",
      },
    });
  },
);
