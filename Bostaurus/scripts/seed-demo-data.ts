import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { PrismaClient } from "@/server/db/types";
import { hashPassword } from "@/server/auth/password";
import { repairDemoRecords } from "./demo-records";

const db = createMongoDbClient();

const demoPassword = `Demo-${randomBytes(12).toString("base64url")}!`;
const staffAccounts = [
  ["demo.superadmin@bostaurus.local", "Demo Super Admin", "SUPER_ADMIN"],
  ["demo.admin@bostaurus.local", "Demo Administrator", "ADMIN"],
  ["demo.labassistant@bostaurus.local", "Demo Lab Assistant", "LAB_ASSISTANT"],
] as const;
const customerAccounts = Array.from({ length: 5 }, (_, index) => ({
  email: `customer${index + 1}@bostaurus.local`,
  name: ["Aarav Singh", "Meera Sharma", "Rohan Verma", "Kavya Patel", "Arjun Yadav"][index],
}));

const categories = [
  ["DEMO_SOIL", "Soil Testing", "Soil health, fertility and nutrient analysis"],
  ["DEMO_WATER", "Water Testing", "Irrigation and livestock water quality"],
  ["DEMO_FEED", "Feed Testing", "Animal feed nutrition and safety"],
  ["DEMO_PLANT", "Plant Testing", "Plant tissue and forage analysis"],
  ["DEMO_OIL", "Oil & Fat Testing", "Quality and composition of oils and fats"],
] as const;
const sampleTypes = [
  ["DEMO_SOIL_SAMPLE", "Soil Sample", "g"],
  ["DEMO_WATER_SAMPLE", "Water Sample", "mL"],
  ["DEMO_FEED_SAMPLE", "Feed Sample", "g"],
  ["DEMO_PLANT_SAMPLE", "Plant Tissue", "g"],
  ["DEMO_OIL_SAMPLE", "Oil Sample", "mL"],
] as const;
const parameters = [
  ["DEMO_PH", "pH", "pH", "NUMERIC"],
  ["DEMO_MOISTURE", "Moisture", "%", "NUMERIC"],
  ["DEMO_PROTEIN", "Crude Protein", "%", "NUMERIC"],
  ["DEMO_NITROGEN", "Nitrogen", "%", "NUMERIC"],
  ["DEMO_FFA", "Free Fatty Acid", "%", "NUMERIC"],
] as const;
const tests = [
  [
    "DEMO_SOIL_HEALTH",
    "Soil Health Profile",
    0,
    "https://images.unsplash.com/photo-1500651230702-0e2d8a49d4ad?auto=format&fit=crop&w=1200&q=80",
    "499.00",
  ],
  [
    "DEMO_WATER_QUALITY",
    "Water Quality Profile",
    1,
    "https://images.unsplash.com/photo-1527100673774-cce25eafaf7f?auto=format&fit=crop&w=1200&q=80",
    "599.00",
  ],
  [
    "DEMO_FEED_NUTRITION",
    "Animal Feed Nutrition",
    2,
    "https://images.unsplash.com/photo-1516467508483-a7212febe31a?auto=format&fit=crop&w=1200&q=80",
    "799.00",
  ],
  [
    "DEMO_PLANT_TISSUE",
    "Plant Tissue Analysis",
    3,
    "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1200&q=80",
    "699.00",
  ],
  [
    "DEMO_OIL_QUALITY",
    "Oil & Fat Quality",
    4,
    "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=1200&q=80",
    "899.00",
  ],
] as const;

async function demoPdf(index: number, reportNumber: string) {
  const document = await PDFDocument.create();
  const page = document.addPage([595, 842]);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  page.drawText("BOSTAURUS LAB", {
    x: 54,
    y: 770,
    size: 22,
    font: bold,
    color: rgb(0.02, 0.2, 0.45),
  });
  page.drawText("Agricultural Laboratory Test Report", { x: 54, y: 738, size: 15, font: bold });
  page.drawText(`Report: ${reportNumber}`, { x: 54, y: 695, size: 12, font });
  page.drawText(`Demo sample ${index + 1}`, { x: 54, y: 672, size: 12, font });
  page.drawText("This PDF is sample data for development and UI review.", {
    x: 54,
    y: 630,
    size: 11,
    font,
  });
  page.drawText("Result: Within the configured reference range", {
    x: 54,
    y: 590,
    size: 12,
    font: bold,
    color: rgb(0, 0.45, 0.25),
  });
  return document.save();
}

try {
  const passwordHash = await hashPassword(demoPassword);
  const reportRoot = path.resolve(process.env.REPORT_LOCAL_STORAGE_DIR || "var/private");
  const reportFiles: { key: string; bytes: Uint8Array; checksum: string }[] = [];
  for (let index = 0; index < 5; index++) {
    const reportNumber = `DEMO-RPT-2026-${String(index + 1).padStart(3, "0")}`;
    const bytes = await demoPdf(index, reportNumber);
    const key = `reports/demo/${reportNumber}.pdf`;
    const target = path.join(reportRoot, ...key.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
    reportFiles.push({ key, bytes, checksum: createHash("sha256").update(bytes).digest("hex") });
  }

  await db.$transaction(
    async (tx) => {
      const roles = new Map(
        (
          await tx.role.findMany({ where: { code: { in: staffAccounts.map((row) => row[2]) } } })
        ).map((role) => [role.code, role]),
      );
      if (roles.size !== 3) throw new Error("Run the foundational seed before demo data.");

      const staffUsers = [];
      for (const [email, name, roleCode] of staffAccounts) {
        const user = await tx.user.upsert({
          where: { email },
          create: {
            email,
            name,
            passwordHash,
            isStaff: true,
            accountType: "STAFF",
            isActive: true,
          },
          update: {
            name,
            passwordHash,
            isStaff: true,
            accountType: "STAFF",
            isActive: true,
            failedAttempts: 0,
            lockedUntil: null,
          },
        });
        await tx.userRole.deleteMany({ where: { userId: user.id } });
        await tx.userRole.create({ data: { userId: user.id, roleId: roles.get(roleCode)!.id } });
        staffUsers.push(user);
      }

      const customerUsers = [];
      for (const customer of customerAccounts) {
        const user = await tx.user.upsert({
          where: { email: customer.email },
          create: {
            email: customer.email,
            emailVerifiedAt: new Date(),
            name: customer.name,
            passwordHash,
            isStaff: false,
            accountType: "CUSTOMER",
            isActive: true,
          },
          update: {
            emailVerifiedAt: new Date(),
            name: customer.name,
            passwordHash,
            isStaff: false,
            accountType: "CUSTOMER",
            isActive: true,
            failedAttempts: 0,
            lockedUntil: null,
          },
        });
        await tx.userRole.deleteMany({ where: { userId: user.id } });
        await tx.customerProfile.upsert({
          where: { userId: user.id },
          create: { userId: user.id, fullName: customer.name, email: customer.email },
          update: { fullName: customer.name, email: customer.email },
        });
        customerUsers.push(user);
      }

      const zoneRows = await tx.zone.findMany({
        where: { isActive: true },
        orderBy: { code: "asc" },
        take: 5,
      });
      if (zoneRows.length < 5) throw new Error("At least five active zones are required.");
      for (let index = 0; index < zoneRows.length; index++) {
        await tx.zoneServiceArea.upsert({
          where: { postalCode: `22600${index + 1}` },
          create: {
            id: `demo-service-area-${index + 1}`,
            zoneId: zoneRows[index].id,
            postalCode: `22600${index + 1}`,
            isActive: true,
            customerArrangedCourierAvailable: true,
            bostaurusPickupAvailable: index % 2 === 0,
          },
          update: {
            zoneId: zoneRows[index].id,
            isActive: true,
            customerArrangedCourierAvailable: true,
            bostaurusPickupAvailable: index % 2 === 0,
          },
        });
      }
      for (const [staffIndex, user] of staffUsers.entries()) {
        await tx.userZone.updateMany({ where: { userId: user.id }, data: { isActive: false } });
        if (staffIndex > 0) {
          for (const zone of zoneRows.slice(0, staffIndex === 1 ? 3 : 2)) {
            await tx.userZone.upsert({
              where: { userId_zoneId: { userId: user.id, zoneId: zone.id } },
              create: { userId: user.id, zoneId: zone.id },
              update: { isActive: true },
            });
          }
        }
      }

      const addressRows = [];
      for (let index = 0; index < 5; index++) {
        addressRows.push(
          await tx.address.upsert({
            where: { id: `demo-address-${index + 1}` },
            create: {
              id: `demo-address-${index + 1}`,
              userId: customerUsers[index].id,
              label: "Farm",
              recipientName: customerAccounts[index].name,
              phone: `98765000${String(index + 1).padStart(2, "0")}`,
              addressLine1: `${index + 1}, Demo Agriculture Road`,
              city: zoneRows[index].name,
              state: "Uttar Pradesh",
              postalCode: `22600${index + 1}`,
              country: "IN",
              isDefault: true,
              isActive: true,
            },
            update: {
              userId: customerUsers[index].id,
              recipientName: customerAccounts[index].name,
              city: zoneRows[index].name,
              postalCode: `22600${index + 1}`,
              isDefault: true,
              isActive: true,
            },
          }),
        );
      }

      const categoryRows = [];
      const sampleTypeRows = [];
      const parameterRows = [];
      for (let index = 0; index < 5; index++) {
        categoryRows.push(
          await tx.testCategory.upsert({
            where: { code: categories[index][0] },
            create: {
              code: categories[index][0],
              name: categories[index][1],
              description: categories[index][2],
              displayOrder: index + 1,
            },
            update: {
              name: categories[index][1],
              description: categories[index][2],
              displayOrder: index + 1,
              isActive: true,
            },
          }),
        );
        sampleTypeRows.push(
          await tx.sampleType.upsert({
            where: { code: sampleTypes[index][0] },
            create: {
              code: sampleTypes[index][0],
              name: sampleTypes[index][1],
              description: `Demo ${sampleTypes[index][1].toLowerCase()} for catalogue review`,
              defaultUnit: sampleTypes[index][2],
            },
            update: {
              name: sampleTypes[index][1],
              defaultUnit: sampleTypes[index][2],
              isActive: true,
            },
          }),
        );
        parameterRows.push(
          await tx.parameterDefinition.upsert({
            where: { code: parameters[index][0] },
            create: {
              code: parameters[index][0],
              name: parameters[index][1],
              description: `Measured ${parameters[index][1].toLowerCase()}`,
              defaultUnit: parameters[index][2],
              resultType: parameters[index][3],
            },
            update: {
              name: parameters[index][1],
              defaultUnit: parameters[index][2],
              resultType: parameters[index][3],
              isActive: true,
            },
          }),
        );
      }

      const testRows = [];
      const versionRows = [];
      for (let index = 0; index < 5; index++) {
        const [code, name, relationIndex, imageUrl, price] = tests[index];
        const test = await tx.test.upsert({
          where: { code },
          create: { code, name, imageUrl, categoryId: categoryRows[relationIndex].id },
          update: { name, imageUrl, categoryId: categoryRows[relationIndex].id, isActive: true },
        });
        const version = await tx.testVersion.upsert({
          where: { testId_versionNumber: { testId: test.id, versionNumber: 1 } },
          create: {
            testId: test.id,
            versionNumber: 1,
            description: `${name} with complete sample requirements and reportable parameters.`,
            sampleTypeId: sampleTypeRows[relationIndex].id,
            sampleQuantity: relationIndex % 2 === 0 ? "250" : "500",
            sampleQuantityUnit: sampleTypes[relationIndex][2],
            sampleInstructions: "Collect a representative sample in a clean, labelled container.",
            customerInstructions:
              "Keep the sample sealed and submit it with the booking reference.",
            turnaroundHours: 48 + index * 12,
            methodReference: `BOST-${String(index + 1).padStart(2, "0")}-2026`,
            status: "PUBLISHED",
            publishedAt: new Date(),
          },
          update: {
            description: `${name} with complete sample requirements and reportable parameters.`,
            sampleTypeId: sampleTypeRows[relationIndex].id,
            status: "PUBLISHED",
            publishedAt: new Date(),
          },
        });
        for (let parameterIndex = 0; parameterIndex < 5; parameterIndex++) {
          const parameter = parameterRows[(index + parameterIndex) % 5];
          await tx.testParameter.upsert({
            where: {
              testVersionId_parameterDefinitionId: {
                testVersionId: version.id,
                parameterDefinitionId: parameter.id,
              },
            },
            create: {
              testVersionId: version.id,
              parameterDefinitionId: parameter.id,
              displayOrder: parameterIndex + 1,
              unit: parameter.defaultUnit,
              isRequired: true,
              decimalPrecision: 2,
              referenceMin: "0",
              referenceMax: "100",
            },
            update: {
              displayOrder: parameterIndex + 1,
              unit: parameter.defaultUnit,
              isRequired: true,
              decimalPrecision: 2,
              referenceMin: "0",
              referenceMax: "100",
            },
          });
        }
        await tx.testPrice.upsert({
          where: { id: `demo-test-price-${index + 1}` },
          create: {
            id: `demo-test-price-${index + 1}`,
            testId: test.id,
            amount: price,
            currency: "INR",
            effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
            isActive: true,
          },
          update: {
            testId: test.id,
            amount: price,
            currency: "INR",
            effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
            effectiveTo: null,
            isActive: true,
          },
        });
        testRows.push(test);
        versionRows.push(version);
      }

      const packageRows = [];
      for (let index = 0; index < 5; index++) {
        const packageRow = await tx.testPackage.upsert({
          where: { code: `DEMO_PACKAGE_${index + 1}` },
          create: {
            code: `DEMO_PACKAGE_${index + 1}`,
            name: [
              "Farm Starter Package",
              "Water & Soil Package",
              "Feed Quality Package",
              "Crop Health Package",
              "Complete Agriculture Package",
            ][index],
            description: "A bundled laboratory package with connected published tests.",
            displayOrder: index + 1,
            isActive: true,
          },
          update: {
            description: "A bundled laboratory package with connected published tests.",
            displayOrder: index + 1,
            isActive: true,
          },
        });
        for (let itemIndex = 0; itemIndex < 2; itemIndex++) {
          const test = testRows[(index + itemIndex) % 5];
          await tx.testPackageItem.upsert({
            where: { packageId_testId: { packageId: packageRow.id, testId: test.id } },
            create: { packageId: packageRow.id, testId: test.id, displayOrder: itemIndex + 1 },
            update: { displayOrder: itemIndex + 1 },
          });
        }
        await tx.testPackagePrice.upsert({
          where: { id: `demo-package-price-${index + 1}` },
          create: {
            id: `demo-package-price-${index + 1}`,
            packageId: packageRow.id,
            amount: String(999 + index * 250),
            currency: "INR",
            effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
            isActive: true,
          },
          update: {
            packageId: packageRow.id,
            amount: String(999 + index * 250),
            effectiveTo: null,
            isActive: true,
          },
        });
        packageRows.push(packageRow);
      }

      for (let index = 0; index < 5; index++) {
        const bookingNumber = `BST-202611140${index + 1}`;
        const booking = await tx.booking.upsert({
          where: { bookingNumber },
          create: {
            bookingNumber,
            customerUserId: customerUsers[index].id,
            serviceZoneId: zoneRows[index].id,
            sourceAddressId: addressRows[index].id,
            addressSnapshot: {
              recipientName: customerAccounts[index].name,
              addressLine1: `${index + 1}, Demo Agriculture Road`,
              city: zoneRows[index].name,
              state: "Uttar Pradesh",
              postalCode: `22600${index + 1}`,
              country: "IN",
            },
            status: index === 4 ? "COMPLETED" : "IN_PROGRESS",
            subtotal: tests[index][4],
            discountAmount: "0",
            total: tests[index][4],
            currency: "INR",
            idempotencyKey: `demo-booking-${index + 1}`,
            requestFingerprint: `demo-fingerprint-${index + 1}`,
            confirmedAt: new Date(),
          },
          update: {
            customerUserId: customerUsers[index].id,
            serviceZoneId: zoneRows[index].id,
            sourceAddressId: addressRows[index].id,
            status: index === 4 ? "COMPLETED" : "IN_PROGRESS",
            confirmedAt: new Date(),
          },
        });
        const bookingItem = await tx.bookingItem.upsert({
          where: { id: `demo-booking-item-${index + 1}` },
          create: {
            id: `demo-booking-item-${index + 1}`,
            bookingId: booking.id,
            testId: testRows[index].id,
            testVersionId: versionRows[index].id,
            sourcePackageId: packageRows[index].id,
            testCodeSnapshot: tests[index][0],
            testNameSnapshot: tests[index][1],
            sourcePackageCodeSnapshot: packageRows[index].code,
            sourcePackageNameSnapshot: packageRows[index].name,
            sourcePackagePriceSnapshot: String(999 + index * 250),
            definitionSnapshot: {
              versionNumber: 1,
              sampleType: sampleTypes[index][1],
              parameters: parameters.map((row) => row[1]),
            },
            unitPrice: tests[index][4],
            currency: "INR",
            displayOrder: 1,
          },
          update: {
            bookingId: booking.id,
            testId: testRows[index].id,
            testVersionId: versionRows[index].id,
            sourcePackageId: packageRows[index].id,
            definitionSnapshot: {
              versionNumber: 1,
              sampleType: sampleTypes[index][1],
              parameters: parameters.map((row) => row[1]),
            },
            unitPrice: tests[index][4],
          },
        });
        const shipment = await tx.shipment.upsert({
          where: { bookingId: booking.id },
          create: {
            id: `demo-shipment-${index + 1}`,
            bookingId: booking.id,
            flow: index % 2 === 0 ? "BOSTAURUS_PICKUP" : "CUSTOMER_COURIER",
            status: index < 2 ? "IN_TRANSIT" : "RECEIVED",
            courierProvider: "Bostaurus Demo Logistics",
            trackingNumber: `DEMO-TRACK-${index + 1}`,
            pickupReference: `DEMO-PICKUP-${index + 1}`,
            scheduledPickupAt: new Date(),
            remarks: "Sample logistics record for UI review",
          },
          update: {
            status: index < 2 ? "IN_TRANSIT" : "RECEIVED",
            courierProvider: "Bostaurus Demo Logistics",
            remarks: "Sample logistics record for UI review",
          },
        });
        await tx.shipmentEvent.upsert({
          where: { id: `demo-shipment-event-${index + 1}` },
          create: {
            id: `demo-shipment-event-${index + 1}`,
            shipmentId: shipment.id,
            actorUserId: staffUsers[1].id,
            eventType: "DEMO_STATUS_UPDATED",
            toStatus: shipment.status,
            notes: "Demo shipment status",
          },
          update: {
            shipmentId: shipment.id,
            actorUserId: staffUsers[1].id,
            toStatus: shipment.status,
          },
        });
        const sample = await tx.sample.upsert({
          where: { bookingItemId: bookingItem.id },
          create: {
            id: `demo-sample-${index + 1}`,
            bookingId: booking.id,
            bookingItemId: bookingItem.id,
            sampleIdentifier: `DEMO-SMP-${index + 1}`,
            sampleTypeCode: sampleTypes[index][0],
            sampleTypeName: sampleTypes[index][1],
            specimenContainer: "Sealed sterile container",
            requiredQuantity: index % 2 === 0 ? "250" : "500",
            quantityUnit: sampleTypes[index][2],
            collectionRequirements: "Representative sample",
            collectedAt: new Date(),
            receivedAt: new Date(),
            receivedQuantity: index % 2 === 0 ? "250" : "500",
            condition: "ACCEPTABLE",
            accessionNumber: `DEMO-ACC-${index + 1}`,
            barcode: `DEMO-BC-${index + 1}`,
            status: "ACCEPTED",
            notes: "Ready for laboratory testing",
          },
          update: {
            bookingId: booking.id,
            status: "ACCEPTED",
            receivedAt: new Date(),
            condition: "ACCEPTABLE",
            accessionNumber: `DEMO-ACC-${index + 1}`,
            barcode: `DEMO-BC-${index + 1}`,
          },
        });
        await tx.sampleEvent.upsert({
          where: { id: `demo-sample-event-${index + 1}` },
          create: {
            id: `demo-sample-event-${index + 1}`,
            sampleId: sample.id,
            actorUserId: staffUsers[2].id,
            eventType: "DEMO_SAMPLE_ACCEPTED",
            toStatus: "ACCEPTED",
            notes: "Demo sample accepted",
          },
          update: { sampleId: sample.id, actorUserId: staffUsers[2].id, toStatus: "ACCEPTED" },
        });
        const labTest = await tx.labTest.upsert({
          where: { bookingItemId_sampleId: { bookingItemId: bookingItem.id, sampleId: sample.id } },
          create: {
            id: `demo-lab-test-${index + 1}`,
            bookingItemId: bookingItem.id,
            sampleId: sample.id,
            testId: testRows[index].id,
            testVersionId: versionRows[index].id,
            status: index < 2 ? "IN_PROGRESS" : "COMPLETED",
            startedAt: new Date(),
            submittedAt: index < 2 ? null : new Date(),
            completedAt: index < 2 ? null : new Date(),
          },
          update: {
            testId: testRows[index].id,
            testVersionId: versionRows[index].id,
            status: index < 2 ? "IN_PROGRESS" : "COMPLETED",
            startedAt: new Date(),
            submittedAt: index < 2 ? null : new Date(),
            completedAt: index < 2 ? null : new Date(),
          },
        });
        await tx.labTestSampleContext.upsert({
          where: { labTestId: labTest.id },
          create: {
            id: `demo-lab-context-${index + 1}`,
            labTestId: labTest.id,
            sampleId: sample.id,
            sampleIdentifier: sample.sampleIdentifier,
            accessionNumber: sample.accessionNumber!,
            barcode: sample.barcode!,
            sampleTypeCode: sample.sampleTypeCode,
            sampleTypeName: sample.sampleTypeName,
            specimenContainer: sample.specimenContainer,
            requiredQuantity: sample.requiredQuantity,
            quantityUnit: sample.quantityUnit,
            receivedQuantity: sample.receivedQuantity,
            condition: "ACCEPTABLE",
            collectionRequirements: sample.collectionRequirements,
            collectedAt: sample.collectedAt,
            receivedAt: sample.receivedAt!,
            acceptedAt: new Date(),
            metadata: { demo: true, source: "seed-demo-data" },
          },
          update: { sampleId: sample.id, metadata: { demo: true, source: "seed-demo-data" } },
        });
        const labParameters = [];
        for (let parameterIndex = 0; parameterIndex < 5; parameterIndex++) {
          const parameter = parameterRows[(index + parameterIndex) % 5];
          labParameters.push(
            await tx.labTestParameter.upsert({
              where: {
                labTestId_parameterDefinitionId: {
                  labTestId: labTest.id,
                  parameterDefinitionId: parameter.id,
                },
              },
              create: {
                labTestId: labTest.id,
                parameterDefinitionId: parameter.id,
                codeSnapshot: parameter.code,
                nameSnapshot: parameter.name,
                resultTypeSnapshot: parameter.resultType,
                unitSnapshot: parameter.defaultUnit,
                isRequiredSnapshot: true,
                decimalPrecision: 2,
                referenceMin: "0",
                referenceMax: "100",
                displayOrder: parameterIndex + 1,
              },
              update: {
                codeSnapshot: parameter.code,
                nameSnapshot: parameter.name,
                unitSnapshot: parameter.defaultUnit,
                displayOrder: parameterIndex + 1,
              },
            }),
          );
        }
        const result = await tx.labResult.upsert({
          where: { labTestId: labTest.id },
          create: {
            id: `demo-lab-result-${index + 1}`,
            labTestId: labTest.id,
            revision: 1,
            submittedAt: index < 2 ? null : new Date(),
            completedAt: index < 2 ? null : new Date(),
          },
          update: {
            revision: 1,
            submittedAt: index < 2 ? null : new Date(),
            completedAt: index < 2 ? null : new Date(),
          },
        });
        for (let parameterIndex = 0; parameterIndex < 5; parameterIndex++) {
          await tx.labResultParameter.upsert({
            where: {
              labResultId_labTestParameterId: {
                labResultId: result.id,
                labTestParameterId: labParameters[parameterIndex].id,
              },
            },
            create: {
              labResultId: result.id,
              labTestParameterId: labParameters[parameterIndex].id,
              numericValue: String(6.5 + index + parameterIndex / 10),
            },
            update: { numericValue: String(6.5 + index + parameterIndex / 10) },
          });
        }
        await tx.labTestEvent.upsert({
          where: { id: `demo-lab-event-${index + 1}` },
          create: {
            id: `demo-lab-event-${index + 1}`,
            labTestId: labTest.id,
            actorUserId: staffUsers[2].id,
            eventType: "DEMO_LAB_STATUS",
            toStatus: labTest.status,
            notes: "Demo laboratory workflow event",
          },
          update: {
            labTestId: labTest.id,
            actorUserId: staffUsers[2].id,
            toStatus: labTest.status,
          },
        });
        const payment = await tx.payment.upsert({
          where: { id: `demo-payment-${index + 1}` },
          create: {
            id: `demo-payment-${index + 1}`,
            bookingId: booking.id,
            customerUserId: customerUsers[index].id,
            provider: "TEST",
            providerOrderId: `demo-order-${index + 1}`,
            providerPaymentId: `demo-payment-reference-${index + 1}`,
            amount: tests[index][4],
            currency: "INR",
            status: "PAID",
            idempotencyKey: `demo-payment-${index + 1}`,
            verifiedAt: new Date(),
          },
          update: {
            bookingId: booking.id,
            customerUserId: customerUsers[index].id,
            amount: tests[index][4],
            status: "PAID",
            verifiedAt: new Date(),
          },
        });
        await tx.paymentEvent.upsert({
          where: { id: `demo-payment-event-${index + 1}` },
          create: {
            id: `demo-payment-event-${index + 1}`,
            provider: "TEST",
            providerEventId: `demo-provider-event-${index + 1}`,
            paymentId: payment.id,
            eventType: "PAYMENT_CONFIRMED",
            outcome: "ACCEPTED",
          },
          update: { paymentId: payment.id, outcome: "ACCEPTED" },
        });
        const report = await tx.report.upsert({
          where: { reportNumber: `DEMO-RPT-2026-${String(index + 1).padStart(3, "0")}` },
          create: {
            id: `demo-report-${index + 1}`,
            reportNumber: `DEMO-RPT-2026-${String(index + 1).padStart(3, "0")}`,
            bookingId: booking.id,
            sampleId: sample.id,
            status: "DRAFT",
          },
          update: { bookingId: booking.id, sampleId: sample.id },
        });
        const file = reportFiles[index];
        const reportVersion = await tx.reportVersion.upsert({
          where: { id: `demo-report-version-${index + 1}` },
          create: {
            id: `demo-report-version-${index + 1}`,
            reportId: report.id,
            versionNumber: 1,
            status: "PUBLISHED",
            snapshotSchemaVersion: 1,
            snapshot: {
              reportNumber: report.reportNumber,
              customer: customerAccounts[index].name,
              test: tests[index][1],
              result: "Within reference range",
              demo: true,
            },
            storageProvider: "LOCAL",
            storageKey: file.key,
            mimeType: "application/pdf",
            fileSize: file.bytes.byteLength,
            checksumSha256: file.checksum,
            createdByUserId: staffUsers[2].id,
            verifiedByUserId: staffUsers[1].id,
            publishedByUserId: staffUsers[0].id,
            generatedAt: new Date(),
            verifiedAt: new Date(),
            publishedAt: new Date(),
          },
          update: {
            snapshot: {
              reportNumber: report.reportNumber,
              customer: customerAccounts[index].name,
              test: tests[index][1],
              result: "Within reference range",
              demo: true,
            },
            storageKey: file.key,
            fileSize: file.bytes.byteLength,
            checksumSha256: file.checksum,
            status: "PUBLISHED",
            verifiedByUserId: staffUsers[1].id,
            publishedByUserId: staffUsers[0].id,
            verifiedAt: new Date(),
            publishedAt: new Date(),
          },
        });
        await tx.report.update({
          where: { id: report.id },
          data: {
            currentVersionId: reportVersion.id,
            currentPublishedVersionId: reportVersion.id,
            status: "PUBLISHED",
          },
        });
        await tx.reportEvent.upsert({
          where: { id: `demo-report-event-${index + 1}` },
          create: {
            id: `demo-report-event-${index + 1}`,
            reportId: report.id,
            reportVersionId: reportVersion.id,
            actorUserId: staffUsers[0].id,
            eventType: "DEMO_REPORT_PUBLISHED",
            toStatus: "PUBLISHED",
            notes: "Demo report ready for download",
          },
          update: {
            reportId: report.id,
            reportVersionId: reportVersion.id,
            actorUserId: staffUsers[0].id,
            toStatus: "PUBLISHED",
          },
        });
        const device = await tx.deviceRegistration.upsert({
          where: { token: `demo-device-token-${index + 1}` },
          create: {
            id: `demo-device-${index + 1}`,
            userId: customerUsers[index].id,
            token: `demo-device-token-${index + 1}`,
            platform: "ANDROID",
            isActive: true,
          },
          update: {
            userId: customerUsers[index].id,
            isActive: true,
            revokedAt: null,
            lastSeenAt: new Date(),
          },
        });
        const notification = await tx.notification.upsert({
          where: { dedupeKey: `demo-report-published-${index + 1}` },
          create: {
            id: `demo-notification-${index + 1}`,
            recipientUserId: customerUsers[index].id,
            type: "REPORT_PUBLISHED",
            title: "Your laboratory report is ready",
            body: `${report.reportNumber} is ready to view and download.`,
            metadata: { reportId: report.id },
            dedupeKey: `demo-report-published-${index + 1}`,
          },
          update: {
            recipientUserId: customerUsers[index].id,
            title: "Your laboratory report is ready",
            body: `${report.reportNumber} is ready to view and download.`,
            metadata: { reportId: report.id },
          },
        });
        await tx.notificationDelivery.upsert({
          where: { id: `demo-notification-delivery-${index + 1}` },
          create: {
            id: `demo-notification-delivery-${index + 1}`,
            notificationId: notification.id,
            deviceRegistrationId: device.id,
            channel: "PUSH",
            status: "SENT",
            providerMessageId: `demo-message-${index + 1}`,
            attemptedAt: new Date(),
            deliveredAt: new Date(),
          },
          update: {
            notificationId: notification.id,
            deviceRegistrationId: device.id,
            status: "SENT",
            deliveredAt: new Date(),
          },
        });
        await tx.auditLog.upsert({
          where: { id: `demo-audit-${index + 1}` },
          create: {
            id: `demo-audit-${index + 1}`,
            actorUserId: staffUsers[1].id,
            action: "DEMO_DATA_REVIEWED",
            resourceType: "Booking",
            resourceId: booking.id,
            zoneId: zoneRows[index].id,
            metadata: { demo: true },
          },
          update: {
            actorUserId: staffUsers[1].id,
            resourceId: booking.id,
            zoneId: zoneRows[index].id,
            metadata: { demo: true },
          },
        });
      }
      await repairDemoRecords(tx);
    },
    { maxWait: 30000, timeout: 300000 },
  );

  const credentialLines = [
    "# Bostaurus demo credentials generated locally",
    `# Generated at ${new Date().toISOString()}`,
    `DEMO_SHARED_PASSWORD=${demoPassword}`,
    ...staffAccounts.map(([email, , role]) => `DEMO_${role}_EMAIL=${email}`),
    ...customerAccounts.map(
      (customer, index) => `DEMO_CUSTOMER_${index + 1}_EMAIL=${customer.email}`,
    ),
    "",
  ];
  await writeFile(".env.demo.local", credentialLines.join("\n"), "utf8");
  console.info("Demo data seeded. Credentials written to .env.demo.local.");
} finally {
  await db.$disconnect();
}
