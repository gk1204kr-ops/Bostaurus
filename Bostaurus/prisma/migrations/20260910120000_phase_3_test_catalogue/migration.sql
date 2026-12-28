-- CreateEnum
CREATE TYPE "TestVersionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'RETIRED');

-- CreateEnum
CREATE TYPE "ParameterResultType" AS ENUM ('NUMERIC', 'TEXT', 'BOOLEAN', 'QUALITATIVE');

-- CreateTable
CREATE TABLE "TestCategory" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TestCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SampleType" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "defaultUnit" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SampleType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Test" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Test_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestVersion" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "description" TEXT,
    "sampleTypeId" TEXT NOT NULL,
    "sampleQuantity" DECIMAL(12,3),
    "sampleQuantityUnit" TEXT,
    "sampleInstructions" TEXT,
    "customerInstructions" TEXT,
    "turnaroundHours" INTEGER,
    "methodReference" TEXT,
    "status" "TestVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "TestVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParameterDefinition" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "defaultUnit" TEXT,
    "resultType" "ParameterResultType" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ParameterDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestParameter" (
    "testVersionId" TEXT NOT NULL,
    "parameterDefinitionId" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "unit" TEXT,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "decimalPrecision" INTEGER,
    "referenceMin" DECIMAL(14,4),
    "referenceMax" DECIMAL(14,4),
    "referenceText" TEXT,

    CONSTRAINT "TestParameter_pkey" PRIMARY KEY ("testVersionId","parameterDefinitionId")
);

-- CreateTable
CREATE TABLE "TestPrice" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TestPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestPackage" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TestPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestPackageItem" (
    "packageId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TestPackageItem_pkey" PRIMARY KEY ("packageId","testId")
);

-- CreateTable
CREATE TABLE "TestPackagePrice" (
    "id" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TestPackagePrice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TestCategory_code_key" ON "TestCategory"("code");

-- CreateIndex
CREATE INDEX "TestCategory_isActive_displayOrder_name_idx" ON "TestCategory"("isActive", "displayOrder", "name");

-- CreateIndex
CREATE UNIQUE INDEX "SampleType_code_key" ON "SampleType"("code");

-- CreateIndex
CREATE INDEX "SampleType_isActive_name_idx" ON "SampleType"("isActive", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Test_code_key" ON "Test"("code");

-- CreateIndex
CREATE INDEX "Test_categoryId_isActive_name_idx" ON "Test"("categoryId", "isActive", "name");

-- CreateIndex
CREATE INDEX "TestVersion_testId_status_versionNumber_idx" ON "TestVersion"("testId", "status", "versionNumber");

-- CreateIndex
CREATE INDEX "TestVersion_sampleTypeId_idx" ON "TestVersion"("sampleTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "TestVersion_testId_versionNumber_key" ON "TestVersion"("testId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ParameterDefinition_code_key" ON "ParameterDefinition"("code");

-- CreateIndex
CREATE INDEX "ParameterDefinition_isActive_name_idx" ON "ParameterDefinition"("isActive", "name");

-- CreateIndex
CREATE INDEX "TestParameter_parameterDefinitionId_idx" ON "TestParameter"("parameterDefinitionId");

-- CreateIndex
CREATE INDEX "TestParameter_testVersionId_displayOrder_idx" ON "TestParameter"("testVersionId", "displayOrder");

-- CreateIndex
CREATE INDEX "TestPrice_testId_isActive_effectiveFrom_idx" ON "TestPrice"("testId", "isActive", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "TestPackage_code_key" ON "TestPackage"("code");

-- CreateIndex
CREATE INDEX "TestPackage_isActive_displayOrder_name_idx" ON "TestPackage"("isActive", "displayOrder", "name");

-- CreateIndex
CREATE INDEX "TestPackageItem_testId_idx" ON "TestPackageItem"("testId");

-- CreateIndex
CREATE INDEX "TestPackageItem_packageId_displayOrder_idx" ON "TestPackageItem"("packageId", "displayOrder");

-- CreateIndex
CREATE INDEX "TestPackagePrice_packageId_isActive_effectiveFrom_idx" ON "TestPackagePrice"("packageId", "isActive", "effectiveFrom");

-- AddForeignKey
ALTER TABLE "Test" ADD CONSTRAINT "Test_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TestCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestVersion" ADD CONSTRAINT "TestVersion_testId_fkey" FOREIGN KEY ("testId") REFERENCES "Test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestVersion" ADD CONSTRAINT "TestVersion_sampleTypeId_fkey" FOREIGN KEY ("sampleTypeId") REFERENCES "SampleType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestParameter" ADD CONSTRAINT "TestParameter_testVersionId_fkey" FOREIGN KEY ("testVersionId") REFERENCES "TestVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestParameter" ADD CONSTRAINT "TestParameter_parameterDefinitionId_fkey" FOREIGN KEY ("parameterDefinitionId") REFERENCES "ParameterDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestPrice" ADD CONSTRAINT "TestPrice_testId_fkey" FOREIGN KEY ("testId") REFERENCES "Test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestPackageItem" ADD CONSTRAINT "TestPackageItem_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "TestPackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestPackageItem" ADD CONSTRAINT "TestPackageItem_testId_fkey" FOREIGN KEY ("testId") REFERENCES "Test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestPackagePrice" ADD CONSTRAINT "TestPackagePrice_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "TestPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Catalogue codes are stable normalized public identifiers.
ALTER TABLE "TestCategory" ADD CONSTRAINT "TestCategory_code_normalized" CHECK (code = upper(btrim(code)) AND code ~ '^[A-Z0-9_-]{2,40}$');
ALTER TABLE "SampleType" ADD CONSTRAINT "SampleType_code_normalized" CHECK (code = upper(btrim(code)) AND code ~ '^[A-Z0-9_-]{2,40}$');
ALTER TABLE "Test" ADD CONSTRAINT "Test_code_normalized" CHECK (code = upper(btrim(code)) AND code ~ '^[A-Z0-9_-]{2,40}$');
ALTER TABLE "ParameterDefinition" ADD CONSTRAINT "ParameterDefinition_code_normalized" CHECK (code = upper(btrim(code)) AND code ~ '^[A-Z0-9_-]{2,40}$');
ALTER TABLE "TestPackage" ADD CONSTRAINT "TestPackage_code_normalized" CHECK (code = upper(btrim(code)) AND code ~ '^[A-Z0-9_-]{2,40}$');
ALTER TABLE "TestVersion" ADD CONSTRAINT "TestVersion_number_positive" CHECK ("versionNumber" > 0);
ALTER TABLE "TestVersion" ADD CONSTRAINT "TestVersion_turnaround_positive" CHECK ("turnaroundHours" IS NULL OR "turnaroundHours" > 0);
ALTER TABLE "TestPrice" ADD CONSTRAINT "TestPrice_amount_positive" CHECK (amount >= 0);
ALTER TABLE "TestPackagePrice" ADD CONSTRAINT "TestPackagePrice_amount_positive" CHECK (amount >= 0);
CREATE UNIQUE INDEX "TestVersion_one_published_per_test" ON "TestVersion"("testId") WHERE status = 'PUBLISHED';

