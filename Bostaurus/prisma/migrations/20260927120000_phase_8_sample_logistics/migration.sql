-- Phase 8: two-path sample logistics, lab intake, accessioning, and chain of custody.
CREATE TYPE "ShipmentFlow" AS ENUM ('CUSTOMER_COURIER', 'BOSTAURUS_PICKUP');
CREATE TYPE "ShipmentStatus" AS ENUM ('PICKUP_REQUESTED', 'PICKUP_SCHEDULED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'RECEIVED', 'CANCELLED', 'EXCEPTION');
CREATE TYPE "SampleStatus" AS ENUM ('EXPECTED', 'RECEIVED', 'ACCEPTED', 'REJECTED');
CREATE TYPE "SampleCondition" AS ENUM ('ACCEPTABLE', 'DAMAGED', 'INSUFFICIENT', 'CONTAMINATED', 'OTHER');

CREATE SEQUENCE "SampleIdentifierSequence" START 1;
CREATE SEQUENCE "AccessionNumberSequence" START 1;

CREATE TABLE "Shipment" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "flow" "ShipmentFlow" NOT NULL,
  "status" "ShipmentStatus" NOT NULL,
  "courierProvider" TEXT,
  "trackingNumber" TEXT,
  "pickupReference" TEXT,
  "scheduledPickupAt" TIMESTAMP(3),
  "pickedUpAt" TIMESTAMP(3),
  "dispatchedAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "receivedAt" TIMESTAMP(3),
  "remarks" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShipmentEvent" (
  "id" TEXT NOT NULL,
  "shipmentId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "fromStatus" "ShipmentStatus",
  "toStatus" "ShipmentStatus" NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShipmentEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Sample" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "bookingItemId" TEXT NOT NULL,
  "sampleIdentifier" TEXT NOT NULL,
  "sampleTypeCode" TEXT NOT NULL,
  "sampleTypeName" TEXT NOT NULL,
  "specimenContainer" TEXT,
  "requiredQuantity" DECIMAL(12,3),
  "quantityUnit" TEXT,
  "collectionRequirements" TEXT,
  "collectedAt" TIMESTAMP(3),
  "receivedAt" TIMESTAMP(3),
  "receivedQuantity" DECIMAL(12,3),
  "condition" "SampleCondition",
  "rejectionReason" TEXT,
  "accessionNumber" TEXT,
  "barcode" TEXT,
  "status" "SampleStatus" NOT NULL DEFAULT 'EXPECTED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Sample_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Sample_received_quantity_positive" CHECK ("receivedQuantity" IS NULL OR "receivedQuantity" > 0),
  CONSTRAINT "Sample_required_quantity_positive" CHECK ("requiredQuantity" IS NULL OR "requiredQuantity" > 0),
  CONSTRAINT "Sample_rejection_reason_required" CHECK ("status" <> 'REJECTED' OR "rejectionReason" IS NOT NULL),
  CONSTRAINT "Sample_accession_required_when_accepted" CHECK ("status" <> 'ACCEPTED' OR ("accessionNumber" IS NOT NULL AND "barcode" IS NOT NULL))
);

CREATE TABLE "SampleEvent" (
  "id" TEXT NOT NULL,
  "sampleId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "fromStatus" "SampleStatus",
  "toStatus" "SampleStatus" NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SampleEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Shipment_bookingId_key" ON "Shipment"("bookingId");
CREATE UNIQUE INDEX "Shipment_trackingNumber_key" ON "Shipment"("trackingNumber");
CREATE UNIQUE INDEX "Shipment_pickupReference_key" ON "Shipment"("pickupReference");
CREATE INDEX "Shipment_status_createdAt_idx" ON "Shipment"("status", "createdAt");
CREATE INDEX "Shipment_flow_status_createdAt_idx" ON "Shipment"("flow", "status", "createdAt");
CREATE INDEX "ShipmentEvent_shipmentId_createdAt_id_idx" ON "ShipmentEvent"("shipmentId", "createdAt", "id");
CREATE INDEX "ShipmentEvent_actorUserId_createdAt_idx" ON "ShipmentEvent"("actorUserId", "createdAt");
CREATE UNIQUE INDEX "Sample_bookingItemId_key" ON "Sample"("bookingItemId");
CREATE UNIQUE INDEX "Sample_sampleIdentifier_key" ON "Sample"("sampleIdentifier");
CREATE UNIQUE INDEX "Sample_accessionNumber_key" ON "Sample"("accessionNumber");
CREATE UNIQUE INDEX "Sample_barcode_key" ON "Sample"("barcode");
CREATE INDEX "Sample_bookingId_status_idx" ON "Sample"("bookingId", "status");
CREATE INDEX "Sample_status_createdAt_idx" ON "Sample"("status", "createdAt");
CREATE INDEX "SampleEvent_sampleId_createdAt_id_idx" ON "SampleEvent"("sampleId", "createdAt", "id");
CREATE INDEX "SampleEvent_actorUserId_createdAt_idx" ON "SampleEvent"("actorUserId", "createdAt");

ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Sample" ADD CONSTRAINT "Sample_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Sample" ADD CONSTRAINT "Sample_bookingItemId_fkey" FOREIGN KEY ("bookingItemId") REFERENCES "BookingItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SampleEvent" ADD CONSTRAINT "SampleEvent_sampleId_fkey" FOREIGN KEY ("sampleId") REFERENCES "Sample"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SampleEvent" ADD CONSTRAINT "SampleEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "code") VALUES
  ('phase8-logistics-view', 'LOGISTICS:VIEW'),
  ('phase8-logistics-manage', 'LOGISTICS:MANAGE'),
  ('phase8-sample-intake', 'SAMPLE:INTAKE')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE (r."code" IN ('SUPER_ADMIN', 'ADMIN') AND p."code" IN ('LOGISTICS:VIEW', 'LOGISTICS:MANAGE', 'SAMPLE:INTAKE'))
   OR (r."code" = 'LAB_ASSISTANT' AND p."code" = 'SAMPLE:INTAKE')
ON CONFLICT DO NOTHING;
