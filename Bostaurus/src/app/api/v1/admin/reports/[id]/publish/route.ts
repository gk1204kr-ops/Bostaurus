import { apiSuccess } from "@/server/api/response";
import { resourceId } from "@/server/api/route-input";
import { protectedRoute } from "@/server/auth/http";
import { getPrisma } from "@/server/db/prisma";
import { publishReport } from "@/server/modules/reporting/service";
import { emitBusinessNotificationSafely } from "@/server/modules/notification/service";

export const POST = protectedRoute(
  "/api/v1/admin/reports/[id]/publish",
  "REPORT:PUBLISH",
  async (request, actor, requestId) => {
    const db = getPrisma();
    const report = await publishReport(db, actor.id, resourceId(request, 1), requestId);
    if (report.currentPublishedVersion)
      await emitBusinessNotificationSafely(db, {
        type: "REPORT_PUBLISHED",
        recipientUserId: report.customer.id,
        reportId: report.id,
        reportNumber: report.reportNumber,
        version: report.currentPublishedVersion.versionNumber,
      });
    return apiSuccess(report);
  },
);
