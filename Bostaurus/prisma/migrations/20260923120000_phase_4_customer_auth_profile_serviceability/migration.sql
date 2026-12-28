-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('STAFF', 'CUSTOMER');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "accountType" "AccountType" NOT NULL DEFAULT 'STAFF';

-- CreateTable
CREATE TABLE "CustomerProfile" (
    "userId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Address" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT,
    "recipientName" TEXT NOT NULL,
    "phone" TEXT,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'IN',
    "landmark" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerOtpChallenge" (
    "id" TEXT NOT NULL,
    "normalizedPhone" TEXT NOT NULL,
    "verifierHash" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerOtpChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessTokenHash" TEXT NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "accessExpiresAt" TIMESTAMP(3) NOT NULL,
    "refreshExpiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "rotatedAt" TIMESTAMP(3),

    CONSTRAINT "CustomerSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ZoneServiceArea" (
    "id" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "customerArrangedCourierAvailable" BOOLEAN NOT NULL DEFAULT true,
    "bostaurusPickupAvailable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ZoneServiceArea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Address_userId_isActive_createdAt_idx" ON "Address"("userId", "isActive", "createdAt");

-- CreateIndex
CREATE INDEX "Address_postalCode_isActive_idx" ON "Address"("postalCode", "isActive");

-- CreateIndex
CREATE INDEX "CustomerOtpChallenge_normalizedPhone_createdAt_idx" ON "CustomerOtpChallenge"("normalizedPhone", "createdAt");

-- CreateIndex
CREATE INDEX "CustomerOtpChallenge_expiresAt_idx" ON "CustomerOtpChallenge"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerSession_accessTokenHash_key" ON "CustomerSession"("accessTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerSession_refreshTokenHash_key" ON "CustomerSession"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "CustomerSession_userId_revokedAt_idx" ON "CustomerSession"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "CustomerSession_accessExpiresAt_idx" ON "CustomerSession"("accessExpiresAt");

-- CreateIndex
CREATE INDEX "CustomerSession_refreshExpiresAt_idx" ON "CustomerSession"("refreshExpiresAt");

-- CreateIndex
CREATE INDEX "ZoneServiceArea_postalCode_isActive_idx" ON "ZoneServiceArea"("postalCode", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "ZoneServiceArea_zoneId_postalCode_key" ON "ZoneServiceArea"("zoneId", "postalCode");

-- CreateIndex
CREATE UNIQUE INDEX "ZoneServiceArea_postalCode_key" ON "ZoneServiceArea"("postalCode");

-- Enforce one active default address per customer and normalized Indian service areas.
CREATE UNIQUE INDEX "Address_one_active_default_per_user" ON "Address"("userId")
WHERE "isActive" = true AND "isDefault" = true;
ALTER TABLE "ZoneServiceArea" ADD CONSTRAINT "ZoneServiceArea_postalCode_format"
CHECK ("postalCode" ~ '^[0-9]{6}$');
ALTER TABLE "Address" ADD CONSTRAINT "Address_postalCode_format"
CHECK ("postalCode" ~ '^[0-9]{6}$');
ALTER TABLE "CustomerOtpChallenge" ADD CONSTRAINT "CustomerOtpChallenge_attemptCount_nonnegative"
CHECK ("attemptCount" >= 0);

-- AddForeignKey
ALTER TABLE "CustomerProfile" ADD CONSTRAINT "CustomerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Address" ADD CONSTRAINT "Address_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerSession" ADD CONSTRAINT "CustomerSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ZoneServiceArea" ADD CONSTRAINT "ZoneServiceArea_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
