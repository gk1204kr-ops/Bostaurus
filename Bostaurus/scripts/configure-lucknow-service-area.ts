import "dotenv/config";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "../src/server/db/types";

// A targeted, idempotent operational configuration; never seeds unrelated data.
const db = createMongoDbClient();
try {
  if (!process.argv.includes("--apply")) {
    console.info(
      "Plan: enable customer-arranged courier for Lucknow PIN 226028. Run with --apply to save. Pickup is not enabled.",
    );
  } else {
    await db.$transaction(
      async (tx) => {
        await tx.$lock("script-lock");
        const existing = await tx.zoneServiceArea.findUnique({
          where: { postalCode: "226028" },
          include: { zone: true },
        });
        if (existing && !existing.zone.isActive)
          throw new Error("Existing zone is inactive; review in admin before enabling service.");
        const zone =
          existing?.zone ??
          (await tx.zone.findFirst({
            where: { isActive: true, name: { equals: "Lucknow", mode: "insensitive" } },
          })) ??
          (await tx.zone.create({
            data: {
              code: "LUCKNOW-226028",
              name: "Lucknow",
              description: "Lucknow service area: 226028",
            },
          }));
        const area = await tx.zoneServiceArea.upsert({
          where: { postalCode: "226028" },
          create: {
            zoneId: zone.id,
            postalCode: "226028",
            isActive: true,
            customerArrangedCourierAvailable: true,
            bostaurusPickupAvailable: false,
          },
          update: { isActive: true, customerArrangedCourierAvailable: true },
        });
        if (!existing || !existing.isActive || !existing.customerArrangedCourierAvailable)
          await tx.auditLog.create({
            data: {
              action: existing ? "SERVICE_AREA_UPDATED" : "SERVICE_AREA_CREATED",
              resourceType: "ZoneServiceArea",
              resourceId: area.id,
              zoneId: zone.id,
              metadata: { source: "configure-lucknow-service-area", postalCode: "226028" },
            },
          });
        console.info(
          JSON.stringify({
            postalCode: area.postalCode,
            zone: zone.name,
            courierAvailable: area.customerArrangedCourierAvailable,
            pickupAvailable: area.bostaurusPickupAvailable,
          }),
        );
      },
      { maxWait: 30000, timeout: 30000 },
    );
  }
} finally {
  await db.$disconnect();
}
