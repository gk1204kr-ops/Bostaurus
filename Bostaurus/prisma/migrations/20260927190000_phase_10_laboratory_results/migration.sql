CREATE TYPE "LabTestStatus" AS ENUM ('QUEUED', 'IN_PROGRESS', 'RESULTS_ENTERED', 'SUBMITTED_FOR_REVIEW', 'COMPLETED', 'CANCELLED');
CREATE TYPE "NumericQualifier" AS ENUM ('LESS_THAN', 'GREATER_THAN');

CREATE TABLE "LabTest" (
  "id" TEXT NOT NULL,
  "bookingItemId" TEXT NOT NULL,
  "sampleId" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "testVersionId" TEXT NOT NULL,
  "status" "LabTestStatus" NOT NULL DEFAULT 'QUEUED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "startedAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  CONSTRAINT "LabTest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LabTest_started_state" CHECK ("status" = 'QUEUED' OR "status" = 'CANCELLED' OR "startedAt" IS NOT NULL),
  CONSTRAINT "LabTest_submitted_state" CHECK ("status" NOT IN ('SUBMITTED_FOR_REVIEW', 'COMPLETED') OR "submittedAt" IS NOT NULL),
  CONSTRAINT "LabTest_completed_state" CHECK ("status" <> 'COMPLETED' OR "completedAt" IS NOT NULL),
  CONSTRAINT "LabTest_cancelled_state" CHECK ("status" <> 'CANCELLED' OR "cancelledAt" IS NOT NULL)
);

CREATE TABLE "LabTestSampleContext" (
  "id" TEXT NOT NULL,
  "labTestId" TEXT NOT NULL,
  "sampleId" TEXT NOT NULL,
  "metadataSchemaVersion" INTEGER NOT NULL DEFAULT 1,
  "sampleIdentifier" TEXT NOT NULL,
  "accessionNumber" TEXT NOT NULL,
  "barcode" TEXT NOT NULL,
  "sampleTypeCode" TEXT NOT NULL,
  "sampleTypeName" TEXT NOT NULL,
  "specimenContainer" TEXT,
  "requiredQuantity" DECIMAL(12,3),
  "quantityUnit" TEXT,
  "receivedQuantity" DECIMAL(12,3),
  "condition" "SampleCondition" NOT NULL,
  "collectionRequirements" TEXT,
  "collectedAt" TIMESTAMP(3),
  "receivedAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3) NOT NULL,
  "metadata" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LabTestSampleContext_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LabTestSampleContext_schema" CHECK ("metadataSchemaVersion" = 1),
  CONSTRAINT "LabTestSampleContext_required_quantity" CHECK ("requiredQuantity" IS NULL OR "requiredQuantity" > 0),
  CONSTRAINT "LabTestSampleContext_received_quantity" CHECK ("receivedQuantity" IS NULL OR "receivedQuantity" > 0)
);

CREATE TABLE "LabTestParameter" (
  "id" TEXT NOT NULL,
  "labTestId" TEXT NOT NULL,
  "parameterDefinitionId" TEXT NOT NULL,
  "codeSnapshot" TEXT NOT NULL,
  "nameSnapshot" TEXT NOT NULL,
  "resultTypeSnapshot" "ParameterResultType" NOT NULL,
  "unitSnapshot" TEXT,
  "isRequiredSnapshot" BOOLEAN NOT NULL,
  "decimalPrecision" INTEGER,
  "referenceMin" DECIMAL(14,4),
  "referenceMax" DECIMAL(14,4),
  "referenceText" TEXT,
  "displayOrder" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LabTestParameter_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LabTestParameter_precision" CHECK ("decimalPrecision" IS NULL OR "decimalPrecision" >= 0),
  CONSTRAINT "LabTestParameter_reference_range" CHECK ("referenceMin" IS NULL OR "referenceMax" IS NULL OR "referenceMin" <= "referenceMax")
);

CREATE TABLE "LabResult" (
  "id" TEXT NOT NULL,
  "labTestId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "submittedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "LabResult_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LabResult_revision_positive" CHECK ("revision" > 0)
);

CREATE TABLE "LabResultParameter" (
  "id" TEXT NOT NULL,
  "labResultId" TEXT NOT NULL,
  "labTestParameterId" TEXT NOT NULL,
  "numericValue" DECIMAL(18,6),
  "numericQualifier" "NumericQualifier",
  "textValue" TEXT,
  "booleanValue" BOOLEAN,
  "qualitativeValue" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LabResultParameter_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LabResultParameter_one_typed_value" CHECK (num_nonnulls("numericValue", "textValue", "booleanValue", "qualitativeValue") = 1),
  CONSTRAINT "LabResultParameter_qualifier_numeric" CHECK ("numericQualifier" IS NULL OR "numericValue" IS NOT NULL),
  CONSTRAINT "LabResultParameter_text_nonempty" CHECK ("textValue" IS NULL OR length(btrim("textValue")) > 0),
  CONSTRAINT "LabResultParameter_qualitative_nonempty" CHECK ("qualitativeValue" IS NULL OR length(btrim("qualitativeValue")) > 0)
);

CREATE TABLE "LabTestEvent" (
  "id" TEXT NOT NULL,
  "labTestId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "fromStatus" "LabTestStatus",
  "toStatus" "LabTestStatus" NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LabTestEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LabTest_bookingItemId_sampleId_key" ON "LabTest"("bookingItemId", "sampleId");
CREATE INDEX "LabTest_sampleId_status_idx" ON "LabTest"("sampleId", "status");
CREATE INDEX "LabTest_status_createdAt_idx" ON "LabTest"("status", "createdAt");
CREATE INDEX "LabTest_testId_status_createdAt_idx" ON "LabTest"("testId", "status", "createdAt");
CREATE UNIQUE INDEX "LabTestSampleContext_labTestId_key" ON "LabTestSampleContext"("labTestId");
CREATE INDEX "LabTestSampleContext_sampleId_createdAt_idx" ON "LabTestSampleContext"("sampleId", "createdAt");
CREATE UNIQUE INDEX "LabTestParameter_labTestId_parameterDefinitionId_key" ON "LabTestParameter"("labTestId", "parameterDefinitionId");
CREATE INDEX "LabTestParameter_labTestId_displayOrder_idx" ON "LabTestParameter"("labTestId", "displayOrder");
CREATE INDEX "LabTestParameter_parameterDefinitionId_idx" ON "LabTestParameter"("parameterDefinitionId");
CREATE UNIQUE INDEX "LabResult_labTestId_key" ON "LabResult"("labTestId");
CREATE INDEX "LabResult_createdAt_idx" ON "LabResult"("createdAt");
CREATE UNIQUE INDEX "LabResultParameter_labResultId_labTestParameterId_key" ON "LabResultParameter"("labResultId", "labTestParameterId");
CREATE INDEX "LabResultParameter_labTestParameterId_idx" ON "LabResultParameter"("labTestParameterId");
CREATE INDEX "LabTestEvent_labTestId_createdAt_id_idx" ON "LabTestEvent"("labTestId", "createdAt", "id");
CREATE INDEX "LabTestEvent_actorUserId_createdAt_idx" ON "LabTestEvent"("actorUserId", "createdAt");

ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_bookingItemId_fkey" FOREIGN KEY ("bookingItemId") REFERENCES "BookingItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_sampleId_fkey" FOREIGN KEY ("sampleId") REFERENCES "Sample"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_testId_fkey" FOREIGN KEY ("testId") REFERENCES "Test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTest" ADD CONSTRAINT "LabTest_testVersionId_fkey" FOREIGN KEY ("testVersionId") REFERENCES "TestVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTestSampleContext" ADD CONSTRAINT "LabTestSampleContext_labTestId_fkey" FOREIGN KEY ("labTestId") REFERENCES "LabTest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTestSampleContext" ADD CONSTRAINT "LabTestSampleContext_sampleId_fkey" FOREIGN KEY ("sampleId") REFERENCES "Sample"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTestParameter" ADD CONSTRAINT "LabTestParameter_labTestId_fkey" FOREIGN KEY ("labTestId") REFERENCES "LabTest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTestParameter" ADD CONSTRAINT "LabTestParameter_parameterDefinitionId_fkey" FOREIGN KEY ("parameterDefinitionId") REFERENCES "ParameterDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabResult" ADD CONSTRAINT "LabResult_labTestId_fkey" FOREIGN KEY ("labTestId") REFERENCES "LabTest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabResultParameter" ADD CONSTRAINT "LabResultParameter_labResultId_fkey" FOREIGN KEY ("labResultId") REFERENCES "LabResult"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabResultParameter" ADD CONSTRAINT "LabResultParameter_labTestParameterId_fkey" FOREIGN KEY ("labTestParameterId") REFERENCES "LabTestParameter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTestEvent" ADD CONSTRAINT "LabTestEvent_labTestId_fkey" FOREIGN KEY ("labTestId") REFERENCES "LabTest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LabTestEvent" ADD CONSTRAINT "LabTestEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "code") VALUES
  ('phase10-lab-test-view', 'LAB_TEST:VIEW'),
  ('phase10-lab-test-start', 'LAB_TEST:START'),
  ('phase10-lab-result-edit', 'LAB_RESULT:EDIT'),
  ('phase10-lab-result-submit', 'LAB_RESULT:SUBMIT'),
  ('phase10-lab-result-review', 'LAB_RESULT:REVIEW')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE (r."code" = 'SUPER_ADMIN' AND p."code" IN ('LAB_TEST:VIEW', 'LAB_TEST:START', 'LAB_RESULT:EDIT', 'LAB_RESULT:SUBMIT', 'LAB_RESULT:REVIEW'))
   OR (r."code" = 'ADMIN' AND p."code" = 'LAB_TEST:VIEW')
   OR (r."code" = 'LAB_ASSISTANT' AND p."code" IN ('LAB_TEST:VIEW', 'LAB_TEST:START', 'LAB_RESULT:EDIT', 'LAB_RESULT:SUBMIT'))
ON CONFLICT DO NOTHING;
