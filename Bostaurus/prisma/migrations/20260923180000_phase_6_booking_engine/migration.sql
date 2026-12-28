-- Phase 6: bookings and immutable booked-test entitlements.
CREATE TYPE "BookingStatus" AS ENUM (
  'DRAFT', 'AWAITING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS',
  'COMPLETED', 'CANCELLED', 'EXPIRED'
);

-- nextval is atomic across concurrent transactions. Gaps are acceptable.
CREATE SEQUENCE "BookingNumberSequence" START WITH 1 INCREMENT BY 1;

CREATE TABLE "Booking" (
  "id" TEXT NOT NULL,
  "bookingNumber" TEXT NOT NULL,
  "customerUserId" TEXT NOT NULL,
  "serviceZoneId" TEXT NOT NULL,
  "sourceAddressId" TEXT NOT NULL,
  "addressSnapshot" JSONB NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'AWAITING_PAYMENT',
  "subtotal" DECIMAL(12,2) NOT NULL,
  "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "total" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "idempotencyKey" TEXT NOT NULL,
  "requestFingerprint" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "confirmedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Booking_amounts_nonnegative" CHECK (
    "subtotal" >= 0 AND "discountAmount" >= 0 AND "total" >= 0
    AND "total" = "subtotal" - "discountAmount"
  ),
  CONSTRAINT "Booking_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$'),
  CONSTRAINT "Booking_number_format" CHECK ("bookingNumber" ~ '^BST-[0-9]{8,}$')
);

CREATE TABLE "BookingItem" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "testId" TEXT NOT NULL,
  "testVersionId" TEXT NOT NULL,
  "sourcePackageId" TEXT,
  "testCodeSnapshot" TEXT NOT NULL,
  "testNameSnapshot" TEXT NOT NULL,
  "sourcePackageCodeSnapshot" TEXT,
  "sourcePackageNameSnapshot" TEXT,
  "sourcePackagePriceSnapshot" DECIMAL(12,2),
  "definitionSnapshot" JSONB NOT NULL,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL,
  "displayOrder" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BookingItem_unit_price_nonnegative" CHECK ("unitPrice" >= 0),
  CONSTRAINT "BookingItem_package_consistency" CHECK (
    ("sourcePackageId" IS NULL AND "sourcePackageCodeSnapshot" IS NULL
      AND "sourcePackageNameSnapshot" IS NULL AND "sourcePackagePriceSnapshot" IS NULL)
    OR
    ("sourcePackageId" IS NOT NULL AND "sourcePackageCodeSnapshot" IS NOT NULL
      AND "sourcePackageNameSnapshot" IS NOT NULL AND "sourcePackagePriceSnapshot" IS NOT NULL
      AND "sourcePackagePriceSnapshot" >= 0)
  )
);

CREATE UNIQUE INDEX "Booking_bookingNumber_key" ON "Booking"("bookingNumber");
CREATE UNIQUE INDEX "Booking_customerUserId_idempotencyKey_key"
  ON "Booking"("customerUserId", "idempotencyKey");
CREATE INDEX "Booking_customerUserId_createdAt_idx" ON "Booking"("customerUserId", "createdAt");
CREATE INDEX "Booking_serviceZoneId_createdAt_idx" ON "Booking"("serviceZoneId", "createdAt");
CREATE INDEX "Booking_status_createdAt_idx" ON "Booking"("status", "createdAt");
CREATE INDEX "BookingItem_bookingId_displayOrder_idx" ON "BookingItem"("bookingId", "displayOrder");
CREATE INDEX "BookingItem_testId_idx" ON "BookingItem"("testId");
CREATE INDEX "BookingItem_testVersionId_idx" ON "BookingItem"("testVersionId");
CREATE INDEX "BookingItem_sourcePackageId_idx" ON "BookingItem"("sourcePackageId");

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_customerUserId_fkey"
  FOREIGN KEY ("customerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_serviceZoneId_fkey"
  FOREIGN KEY ("serviceZoneId") REFERENCES "Zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_testId_fkey"
  FOREIGN KEY ("testId") REFERENCES "Test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_testVersionId_fkey"
  FOREIGN KEY ("testVersionId") REFERENCES "TestVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_sourcePackageId_fkey"
  FOREIGN KEY ("sourcePackageId") REFERENCES "TestPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Minimal staff visibility: Super Admin globally, Admin by assigned zones.
INSERT INTO "Permission" ("id", "code")
VALUES ('phase6-booking-view', 'BOOKING:VIEW')
ON CONFLICT ("code") DO NOTHING;
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE r."code" IN ('SUPER_ADMIN', 'ADMIN') AND p."code" = 'BOOKING:VIEW'
ON CONFLICT DO NOTHING;
