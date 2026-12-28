import type { Prisma } from "@/server/db/types";
import {
  bookingAddressSnapshotSchema,
  bookingDefinitionSnapshotSchema,
} from "@/server/modules/booking/schemas";
import { reportSnapshotSchema } from "@/server/modules/reporting/schemas";

// Only the five explicit development fixtures are eligible for these repairs.
export async function repairDemoRecords(tx: Prisma.TransactionClient) {
  const items = await tx.bookingItem.findMany({
    where: {
      id: { in: Array.from({ length: 5 }, (_, index) => `demo-booking-item-${index + 1}`) },
    },
    include: {
      booking: { include: { customer: { include: { customerProfile: true } } } },
      test: { include: { category: true } },
      testVersion: {
        include: {
          sampleType: true,
          parameters: { include: { parameterDefinition: true }, orderBy: { displayOrder: "asc" } },
        },
      },
      sample: {
        include: {
          report: { include: { versions: true } },
          labTests: {
            include: {
              parameters: true,
              result: { include: { parameters: true } },
              sampleContext: true,
            },
          },
        },
      },
    },
  });
  let reports = 0;
  for (const item of items) {
    const address = await tx.address.findUniqueOrThrow({
      where: { id: item.booking.sourceAddressId },
    });
    const version = item.testVersion;
    const definition = bookingDefinitionSnapshotSchema.parse({
      schemaVersion: 1,
      category: { code: item.test.category.code, name: item.test.category.name },
      description: version.description,
      sampleType: { code: version.sampleType.code, name: version.sampleType.name },
      sampleQuantity: version.sampleQuantity?.toString() ?? null,
      sampleQuantityUnit: version.sampleQuantityUnit,
      sampleInstructions: version.sampleInstructions,
      customerInstructions: version.customerInstructions,
      turnaroundHours: version.turnaroundHours,
      methodReference: version.methodReference,
      parameters: version.parameters.map((parameter) => ({
        parameterDefinitionId: parameter.parameterDefinitionId,
        code: parameter.parameterDefinition.code,
        name: parameter.parameterDefinition.name,
        resultType: parameter.parameterDefinition.resultType,
        unit: parameter.unit ?? parameter.parameterDefinition.defaultUnit,
        isRequired: parameter.isRequired,
        decimalPrecision: parameter.decimalPrecision,
        referenceMin: parameter.referenceMin?.toString() ?? null,
        referenceMax: parameter.referenceMax?.toString() ?? null,
        referenceText: parameter.referenceText,
        displayOrder: parameter.displayOrder,
      })),
    });
    await tx.booking.update({
      where: { id: item.bookingId },
      data: {
        addressSnapshot: bookingAddressSnapshotSchema.parse({
          schemaVersion: 1,
          label: address.label,
          recipientName: address.recipientName,
          phone: address.phone,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          landmark: address.landmark,
        }),
      },
    });
    await tx.bookingItem.update({
      where: { id: item.id },
      data: {
        definitionSnapshot: definition,
        sourcePackageId: null,
        sourcePackageCodeSnapshot: null,
        sourcePackageNameSnapshot: null,
        sourcePackagePriceSnapshot: null,
      },
    });
    const sample = item.sample;
    if (!sample?.report) continue;
    for (const reportVersion of sample.report.versions) {
      const completedAt = reportVersion.generatedAt;
      const snapshot = reportSnapshotSchema.parse({
        schemaVersion: 1,
        reportNumber: sample.report.reportNumber,
        versionNumber: reportVersion.versionNumber,
        generatedAt: completedAt.toISOString(),
        laboratory: {
          name: "Bostaurus Lab",
          description: "Development sample report — not for diagnostic or commercial use",
          address: null,
          contact: null,
        },
        customer: {
          fullName: item.booking.customer.customerProfile?.fullName ?? item.booking.customer.name,
        },
        booking: { bookingNumber: item.booking.bookingNumber },
        sample: {
          sampleIdentifier: sample.sampleIdentifier,
          accessionNumber: sample.accessionNumber,
          barcode: sample.barcode,
          sampleTypeCode: sample.sampleTypeCode,
          sampleTypeName: sample.sampleTypeName,
          specimenContainer: sample.specimenContainer,
          receivedQuantity: sample.receivedQuantity?.toString() ?? null,
          quantityUnit: sample.quantityUnit,
          condition: sample.condition,
          collectedAt: sample.collectedAt?.toISOString() ?? null,
          receivedAt: sample.receivedAt?.toISOString(),
          acceptedAt: completedAt.toISOString(),
        },
        tests: sample.labTests.map((test) => ({
          labTestId: test.id,
          testCode: item.testCodeSnapshot,
          testName: item.testNameSnapshot,
          testVersion: version.versionNumber,
          completedAt: completedAt.toISOString(),
          results: test.parameters.map((parameter) => {
            const result = test.result?.parameters.find(
              (value) => value.labTestParameterId === parameter.id,
            );
            if (!result) throw new Error(`Missing demo result for ${parameter.id}`);
            return {
              parameterCode: parameter.codeSnapshot,
              parameterName: parameter.nameSnapshot,
              resultType: parameter.resultTypeSnapshot,
              displayValue:
                result.numericValue?.toString() ??
                result.textValue ??
                result.qualitativeValue ??
                String(result.booleanValue),
              numericValue: result.numericValue?.toString() ?? null,
              numericQualifier: result.numericQualifier,
              textValue: result.textValue,
              booleanValue: result.booleanValue,
              qualitativeValue: result.qualitativeValue,
              unit: parameter.unitSnapshot,
              referenceMin: parameter.referenceMin?.toString() ?? null,
              referenceMax: parameter.referenceMax?.toString() ?? null,
              referenceText: parameter.referenceText,
              displayOrder: parameter.displayOrder,
            };
          }),
        })),
      });
      await tx.reportVersion.update({ where: { id: reportVersion.id }, data: { snapshot } });
      for (const test of sample.labTests) {
        await tx.labTest.update({
          where: { id: test.id },
          data: { status: "COMPLETED", submittedAt: completedAt, completedAt },
        });
        if (test.result)
          await tx.labResult.update({
            where: { id: test.result.id },
            data: { submittedAt: completedAt, completedAt },
          });
      }
      reports++;
    }
    await tx.booking.update({ where: { id: item.bookingId }, data: { status: "COMPLETED" } });
    await tx.shipment.updateMany({
      where: { bookingId: item.bookingId, id: { startsWith: "demo-shipment-" } },
      data: { status: "RECEIVED", receivedAt: sample.receivedAt },
    });
  }
  return { repairedDemoBookings: items.length, repairedDemoReports: reports };
}
