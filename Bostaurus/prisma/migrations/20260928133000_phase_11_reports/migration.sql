CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'AWAITING_VERIFICATION', 'VERIFIED', 'PUBLISHED');
CREATE TYPE "ReportVersionStatus" AS ENUM ('AWAITING_VERIFICATION', 'VERIFIED', 'PUBLISHED', 'SUPERSEDED');
CREATE TYPE "ReportStorageProvider" AS ENUM ('LOCAL', 'S3');

CREATE SEQUENCE "ReportNumberSequence" START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;

CREATE TABLE "Report" (
  "id" TEXT NOT NULL,
  "reportNumber" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "sampleId" TEXT NOT NULL,
  "status" "ReportStatus" NOT NULL DEFAULT 'DRAFT',
  "currentVersionId" TEXT,
  "currentPublishedVersionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Report_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Report_published_pointer" CHECK ("status" <> 'PUBLISHED' OR "currentPublishedVersionId" IS NOT NULL)
);

CREATE TABLE "ReportVersion" (
  "id" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "versionNumber" INTEGER NOT NULL,
  "status" "ReportVersionStatus" NOT NULL DEFAULT 'AWAITING_VERIFICATION',
  "snapshotSchemaVersion" INTEGER NOT NULL DEFAULT 1,
  "snapshot" JSONB NOT NULL,
  "storageProvider" "ReportStorageProvider" NOT NULL,
  "storageKey" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
  "fileSize" INTEGER NOT NULL,
  "checksumSha256" TEXT NOT NULL,
  "amendmentReason" TEXT,
  "createdByUserId" TEXT NOT NULL,
  "verifiedByUserId" TEXT,
  "publishedByUserId" TEXT,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "verifiedAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReportVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReportVersion_version_positive" CHECK ("versionNumber" > 0),
  CONSTRAINT "ReportVersion_snapshot_schema" CHECK ("snapshotSchemaVersion" = 1),
  CONSTRAINT "ReportVersion_file_size" CHECK ("fileSize" > 0),
  CONSTRAINT "ReportVersion_mime" CHECK ("mimeType" = 'application/pdf'),
  CONSTRAINT "ReportVersion_checksum" CHECK ("checksumSha256" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "ReportVersion_amendment_reason" CHECK ("versionNumber" = 1 OR length(btrim("amendmentReason")) > 0),
  CONSTRAINT "ReportVersion_verified_state" CHECK ("status" = 'AWAITING_VERIFICATION' OR "verifiedAt" IS NOT NULL),
  CONSTRAINT "ReportVersion_published_state" CHECK ("status" NOT IN ('PUBLISHED', 'SUPERSEDED') OR "publishedAt" IS NOT NULL)
);

CREATE TABLE "ReportEvent" (
  "id" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "reportVersionId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "fromStatus" "ReportVersionStatus",
  "toStatus" "ReportVersionStatus" NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReportEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Report_reportNumber_key" ON "Report"("reportNumber");
CREATE UNIQUE INDEX "Report_sampleId_key" ON "Report"("sampleId");
CREATE UNIQUE INDEX "Report_currentVersionId_key" ON "Report"("currentVersionId");
CREATE UNIQUE INDEX "Report_currentPublishedVersionId_key" ON "Report"("currentPublishedVersionId");
CREATE INDEX "Report_bookingId_createdAt_idx" ON "Report"("bookingId", "createdAt");
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
CREATE UNIQUE INDEX "ReportVersion_reportId_versionNumber_key" ON "ReportVersion"("reportId", "versionNumber");
CREATE UNIQUE INDEX "ReportVersion_storageProvider_storageKey_key" ON "ReportVersion"("storageProvider", "storageKey");
CREATE INDEX "ReportVersion_status_createdAt_idx" ON "ReportVersion"("status", "createdAt");
CREATE INDEX "ReportVersion_createdByUserId_createdAt_idx" ON "ReportVersion"("createdByUserId", "createdAt");
CREATE INDEX "ReportVersion_verifiedByUserId_verifiedAt_idx" ON "ReportVersion"("verifiedByUserId", "verifiedAt");
CREATE INDEX "ReportVersion_publishedByUserId_publishedAt_idx" ON "ReportVersion"("publishedByUserId", "publishedAt");
CREATE INDEX "ReportEvent_reportId_createdAt_id_idx" ON "ReportEvent"("reportId", "createdAt", "id");
CREATE INDEX "ReportEvent_reportVersionId_createdAt_id_idx" ON "ReportEvent"("reportVersionId", "createdAt", "id");
CREATE INDEX "ReportEvent_actorUserId_createdAt_idx" ON "ReportEvent"("actorUserId", "createdAt");

ALTER TABLE "Report" ADD CONSTRAINT "Report_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Report" ADD CONSTRAINT "Report_sampleId_fkey" FOREIGN KEY ("sampleId") REFERENCES "Sample"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportVersion" ADD CONSTRAINT "ReportVersion_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportVersion" ADD CONSTRAINT "ReportVersion_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportVersion" ADD CONSTRAINT "ReportVersion_verifiedByUserId_fkey" FOREIGN KEY ("verifiedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportVersion" ADD CONSTRAINT "ReportVersion_publishedByUserId_fkey" FOREIGN KEY ("publishedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Report" ADD CONSTRAINT "Report_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "ReportVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Report" ADD CONSTRAINT "Report_currentPublishedVersionId_fkey" FOREIGN KEY ("currentPublishedVersionId") REFERENCES "ReportVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportEvent" ADD CONSTRAINT "ReportEvent_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportEvent" ADD CONSTRAINT "ReportEvent_reportVersionId_fkey" FOREIGN KEY ("reportVersionId") REFERENCES "ReportVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportEvent" ADD CONSTRAINT "ReportEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "code") VALUES
  ('phase11-report-view', 'REPORT:VIEW'),
  ('phase11-report-generate', 'REPORT:GENERATE'),
  ('phase11-report-verify', 'REPORT:VERIFY'),
  ('phase11-report-publish', 'REPORT:PUBLISH')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE (r."code" = 'SUPER_ADMIN' AND p."code" IN ('REPORT:VIEW', 'REPORT:GENERATE', 'REPORT:VERIFY', 'REPORT:PUBLISH'))
   OR (r."code" = 'ADMIN' AND p."code" = 'REPORT:VIEW')
   OR (r."code" = 'LAB_ASSISTANT' AND p."code" IN ('REPORT:VIEW', 'REPORT:GENERATE'))
ON CONFLICT DO NOTHING;
