import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/server/db/types";
import { acceptSample, receiveSample, rejectSample } from "@/server/modules/logistics/service";
import {
  completeLabTest,
  ensureLabTestForAcceptedSample,
  getLabTest,
  listLabTests,
  saveLabResults,
  startLabTest,
  submitLabResults,
} from "@/server/modules/laboratory/service";

const nonce = randomBytes(6).toString("hex").toUpperCase();
const created = {
  zones: [] as string[],
  customers: [] as string[],
  addresses: [] as string[],
  bookings: [] as string[],
  items: [] as string[],
  shipments: [] as string[],
  samples: [] as string[],
  parameters: [] as string[],
};
let db: PrismaClient;
let superId = "";
let adminId = "";
let labId = "";
let zoneA = "";
let zoneB = "";
let categoryId = "";
let sampleTypeId = "";
let testId = "";
let versionId = "";
let mainSampleId = "";
let mainItemId = "";
let rejectedSampleId = "";
let outsideSampleId = "";
let outsideItemId = "";
let mainLabTestId = "";
let outsideLabTestId = "";

const parameterDefinitions = [
  { code: `P10NUM${nonce}`, name: "Numeric result", resultType: "NUMERIC" as const },
  { code: `P10TXT${nonce}`, name: "Text result", resultType: "TEXT" as const },
  { code: `P10BOOL${nonce}`, name: "Boolean result", resultType: "BOOLEAN" as const },
  { code: `P10QUAL${nonce}`, name: "Qualitative result", resultType: "QUALITATIVE" as const },
];
const parameterIdsByCode = new Map<string, string>();

function definition() {
  return {
    schemaVersion: 1,
    category: { code: `P10CAT${nonce}`, name: "Phase 10 category" },
    description: "Frozen Phase 10 definition",
    sampleType: { code: `P10SOIL${nonce}`, name: "Phase 10 soil" },
    sampleQuantity: "25.000",
    sampleQuantityUnit: "g",
    sampleInstructions: "Keep sealed",
    customerInstructions: "Collect a representative sample",
    turnaroundHours: 24,
    methodReference: "BST-P10",
    parameters: parameterDefinitions.map((parameter, index) => ({
      parameterDefinitionId: parameterIdsByCode.get(parameter.code),
      code: parameter.code,
      name: parameter.name,
      resultType: parameter.resultType,
      unit: parameter.resultType === "NUMERIC" ? "mg/kg" : null,
      isRequired: true,
      decimalPrecision: parameter.resultType === "NUMERIC" ? 2 : null,
      referenceMin: parameter.resultType === "NUMERIC" ? "0.0000" : null,
      referenceMax: parameter.resultType === "NUMERIC" ? "10.0000" : null,
      referenceText: parameter.resultType === "QUALITATIVE" ? "Expected: CLEAR" : null,
      displayOrder: index + 1,
    })),
  };
}

async function createCustomer(zoneId: string, label: string) {
  const customer = await db.user.create({
    data: {
      phone: `+918${String(randomBytes(4).readUInt32BE(0)).padStart(9, "0").slice(0, 9)}`,
      name: `Phase 10 ${label}`,
      accountType: "CUSTOMER",
      isStaff: false,
      customerProfile: { create: { fullName: `Phase 10 ${label}` } },
    },
  });
  created.customers.push(customer.id);
  const address = await db.address.create({
    data: {
      userId: customer.id,
      recipientName: customer.name,
      addressLine1: "Laboratory test road",
      city: "Pune",
      state: "Maharashtra",
      postalCode: zoneId === zoneA ? "411051" : "560051",
      isDefault: true,
    },
  });
  created.addresses.push(address.id);
  return { customer, address, zoneId };
}

async function createExpectedSample(
  owner: Awaited<ReturnType<typeof createCustomer>>,
  suffix: string,
) {
  const booking = await db.booking.create({
    data: {
      bookingNumber: `BST-${String(randomBytes(4).readUInt32BE(0) % 100000000).padStart(8, "0")}`,
      customerUserId: owner.customer.id,
      serviceZoneId: owner.zoneId,
      sourceAddressId: owner.address.id,
      addressSnapshot: {
        schemaVersion: 1,
        label: null,
        recipientName: owner.customer.name,
        phone: owner.customer.phone,
        addressLine1: "Laboratory test road",
        addressLine2: null,
        city: "Pune",
        state: "Maharashtra",
        postalCode: owner.zoneId === zoneA ? "411051" : "560051",
        country: "IN",
        landmark: null,
      },
      status: "CONFIRMED",
      subtotal: "250.00",
      discountAmount: "0.00",
      total: "250.00",
      currency: "INR",
      idempotencyKey: randomUUID(),
      requestFingerprint: randomUUID(),
      confirmedAt: new Date(),
    },
  });
  created.bookings.push(booking.id);
  const item = await db.bookingItem.create({
    data: {
      bookingId: booking.id,
      testId,
      testVersionId: versionId,
      testCodeSnapshot: `P10TEST${nonce}`,
      testNameSnapshot: "Phase 10 laboratory test",
      definitionSnapshot: definition(),
      unitPrice: "250.00",
      currency: "INR",
      displayOrder: 0,
    },
  });
  created.items.push(item.id);
  const shipment = await db.shipment.create({
    data: {
      bookingId: booking.id,
      flow: "CUSTOMER_COURIER",
      status: "IN_TRANSIT",
      courierProvider: "Phase 10 Courier",
      trackingNumber: `P10${suffix}${nonce}`,
      dispatchedAt: new Date(),
    },
  });
  created.shipments.push(shipment.id);
  const sample = await db.sample.create({
    data: {
      bookingId: booking.id,
      bookingItemId: item.id,
      sampleIdentifier: `P10-SAMPLE-${suffix}-${nonce}`,
      sampleTypeCode: `P10SOIL${nonce}`,
      sampleTypeName: "Phase 10 soil",
      requiredQuantity: "25.000",
      quantityUnit: "g",
      collectionRequirements: "Collect a representative sample",
      collectedAt: new Date(Date.now() - 3600000),
    },
  });
  created.samples.push(sample.id);
  return { booking, item, shipment, sample };
}

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error("Explicit TEST_DATABASE_URL is required");
  db = createMongoDbClient();
  const [superUser, admin, lab] = await Promise.all([
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "SUPER_ADMIN" } } } },
    }),
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "ADMIN" } } } },
    }),
    db.user.findFirstOrThrow({
      where: { isStaff: true, roles: { some: { role: { code: "LAB_ASSISTANT" } } } },
    }),
  ]);
  superId = superUser.id;
  adminId = admin.id;
  labId = lab.id;
  const zones = await Promise.all([
    db.zone.create({ data: { code: `P10A${nonce}`, name: `Phase 10 A ${nonce}` } }),
    db.zone.create({ data: { code: `P10B${nonce}`, name: `Phase 10 B ${nonce}` } }),
  ]);
  zoneA = zones[0].id;
  zoneB = zones[1].id;
  created.zones.push(zoneA, zoneB);
  await db.userZone.createMany({
    data: [
      { userId: adminId, zoneId: zoneA },
      { userId: labId, zoneId: zoneA },
    ],
  });

  const category = await db.testCategory.create({
    data: { code: `P10CAT${nonce}`, name: "Phase 10 category" },
  });
  categoryId = category.id;
  const sampleType = await db.sampleType.create({
    data: { code: `P10SOIL${nonce}`, name: "Phase 10 soil", defaultUnit: "g" },
  });
  sampleTypeId = sampleType.id;
  const test = await db.test.create({
    data: { code: `P10TEST${nonce}`, name: "Phase 10 laboratory test", categoryId },
  });
  testId = test.id;
  const version = await db.testVersion.create({
    data: { testId, versionNumber: 1, sampleTypeId, status: "PUBLISHED", publishedAt: new Date() },
  });
  versionId = version.id;
  for (const [index, input] of parameterDefinitions.entries()) {
    const parameter = await db.parameterDefinition.create({ data: { ...input } });
    created.parameters.push(parameter.id);
    parameterIdsByCode.set(input.code, parameter.id);
    await db.testParameter.create({
      data: {
        testVersionId: versionId,
        parameterDefinitionId: parameter.id,
        displayOrder: index + 1,
        isRequired: true,
        unit: input.resultType === "NUMERIC" ? "mg/kg" : null,
        decimalPrecision: input.resultType === "NUMERIC" ? 2 : null,
        referenceMin: input.resultType === "NUMERIC" ? "0" : null,
        referenceMax: input.resultType === "NUMERIC" ? "10" : null,
      },
    });
  }

  const ownerA = await createCustomer(zoneA, "Customer A");
  const ownerB = await createCustomer(zoneB, "Customer B");
  const main = await createExpectedSample(ownerA, "MAIN");
  mainSampleId = main.sample.id;
  mainItemId = main.item.id;
  const rejected = await createExpectedSample(ownerA, "REJECT");
  rejectedSampleId = rejected.sample.id;
  const outside = await createExpectedSample(ownerB, "OUTSIDE");
  outsideSampleId = outside.sample.id;
  outsideItemId = outside.item.id;
}, 180000);

afterAll(async () => {
  if (!db) return;
  const labIds = (
    await db.labTest.findMany({
      where: { sampleId: { in: created.samples } },
      select: { id: true },
    })
  ).map((row) => row.id);
  await db.labResultParameter.deleteMany({
    where: { labResult: { is: { labTestId: { in: labIds } } } },
  });
  await db.labResult.deleteMany({ where: { labTestId: { in: labIds } } });
  await db.labTestEvent.deleteMany({ where: { labTestId: { in: labIds } } });
  await db.labTestParameter.deleteMany({ where: { labTestId: { in: labIds } } });
  await db.labTestSampleContext.deleteMany({ where: { labTestId: { in: labIds } } });
  await db.labTest.deleteMany({ where: { id: { in: labIds } } });
  await db.sampleEvent.deleteMany({ where: { sampleId: { in: created.samples } } });
  await db.shipmentEvent.deleteMany({ where: { shipmentId: { in: created.shipments } } });
  await db.auditLog.deleteMany({ where: { zoneId: { in: created.zones } } });
  await db.sample.deleteMany({ where: { id: { in: created.samples } } });
  await db.shipment.deleteMany({ where: { id: { in: created.shipments } } });
  await db.bookingItem.deleteMany({ where: { id: { in: created.items } } });
  await db.booking.deleteMany({ where: { id: { in: created.bookings } } });
  await db.testParameter.deleteMany({ where: { testVersionId: versionId } });
  await db.testVersion.delete({ where: { id: versionId } });
  await db.test.delete({ where: { id: testId } });
  await db.parameterDefinition.deleteMany({ where: { id: { in: created.parameters } } });
  await db.sampleType.delete({ where: { id: sampleTypeId } });
  await db.testCategory.delete({ where: { id: categoryId } });
  await db.userZone.deleteMany({ where: { zoneId: { in: created.zones } } });
  await db.address.deleteMany({ where: { id: { in: created.addresses } } });
  await db.user.deleteMany({ where: { id: { in: created.customers } } });
  await db.zone.deleteMany({ where: { id: { in: created.zones } } });
  await db.$disconnect();
}, 180000);

describe("Phase 10 laboratory workflow", () => {
  it("creates one frozen LabTest atomically only after sample acceptance", async () => {
    await expect(
      ensureLabTestForAcceptedSample(db, labId, mainSampleId, randomUUID()),
    ).rejects.toMatchObject({ code: "LAB_TEST_NOT_READY" });
    await db.parameterDefinition.update({
      where: { id: parameterIdsByCode.get(parameterDefinitions[0].code)! },
      data: { code: `P10NUM-UPDATED-${nonce}` },
    });
    await receiveSample(
      db,
      labId,
      mainSampleId,
      { receivedQuantity: "24.500", condition: "ACCEPTABLE", specimenContainer: "Sealed pouch" },
      randomUUID(),
    );
    const accepted = await acceptSample(db, labId, mainSampleId, {}, randomUUID());
    expect(accepted.status).toBe("ACCEPTED");
    const createdTest = await db.labTest.findUniqueOrThrow({
      where: { bookingItemId_sampleId: { bookingItemId: mainItemId, sampleId: mainSampleId } },
      include: { sampleContext: true, parameters: true, result: true, events: true },
    });
    mainLabTestId = createdTest.id;
    expect(createdTest).toMatchObject({ status: "QUEUED", testId, testVersionId: versionId });
    expect(createdTest.sampleContext).toMatchObject({
      sampleTypeName: "Phase 10 soil",
      receivedQuantity: expect.anything(),
      metadataSchemaVersion: 1,
    });
    expect(createdTest.parameters).toHaveLength(4);
    expect(createdTest.result?.revision).toBe(1);
    expect(createdTest.events.map((event) => event.eventType)).toContain("LAB_TEST_CREATED");
    const ensured = await Promise.all([
      ensureLabTestForAcceptedSample(db, labId, mainSampleId, randomUUID()),
      ensureLabTestForAcceptedSample(db, labId, mainSampleId, randomUUID()),
    ]);
    expect(new Set(ensured.map((row) => row.id))).toEqual(new Set([mainLabTestId]));
    await expect(
      ensureLabTestForAcceptedSample(db, labId, mainSampleId, randomUUID(), outsideItemId),
    ).rejects.toMatchObject({ code: "LAB_TEST_NOT_READY" });

    await receiveSample(
      db,
      labId,
      rejectedSampleId,
      { receivedQuantity: "2.000", condition: "INSUFFICIENT" },
      randomUUID(),
    );
    await rejectSample(
      db,
      labId,
      rejectedSampleId,
      { rejectionReason: "Too little material" },
      randomUUID(),
    );
    expect(await db.labTest.count({ where: { sampleId: rejectedSampleId } })).toBe(0);
  });

  it("preserves sample and parameter context after source records change", async () => {
    await db.sample.update({
      where: { id: mainSampleId },
      data: { sampleTypeName: "Changed mutable label", notes: "Changed after acceptance" },
    });
    const numeric = await db.parameterDefinition.findUniqueOrThrow({
      where: { id: parameterIdsByCode.get(parameterDefinitions[0].code)! },
    });
    await db.parameterDefinition.update({
      where: { id: numeric.id },
      data: { name: "Changed catalogue name", defaultUnit: "ppm" },
    });
    const detail = await getLabTest(db, labId, mainLabTestId);
    expect(detail.sampleContext?.sampleTypeName).toBe("Phase 10 soil");
    expect(detail.parameters[0]).toMatchObject({
      name: "Numeric result",
      unit: "mg/kg",
      referenceMin: "0",
    });
  });

  it("enforces zone scope and Admin read-only access", async () => {
    await receiveSample(
      db,
      superId,
      outsideSampleId,
      { receivedQuantity: "25.000", condition: "ACCEPTABLE" },
      randomUUID(),
    );
    await acceptSample(db, superId, outsideSampleId, {}, randomUUID());
    outsideLabTestId = (
      await db.labTest.findUniqueOrThrow({
        where: {
          bookingItemId_sampleId: { bookingItemId: outsideItemId, sampleId: outsideSampleId },
        },
      })
    ).id;
    await expect(getLabTest(db, labId, outsideLabTestId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(startLabTest(db, labId, outsideLabTestId, randomUUID())).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      saveLabResults(db, labId, outsideLabTestId, { parameters: [] }, randomUUID()),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(
      (await listLabTests(db, labId, { page: 1, pageSize: 100 })).items.some(
        (row) => row.id === outsideLabTestId,
      ),
    ).toBe(false);
    expect(
      (await listLabTests(db, superId, { page: 1, pageSize: 100, zoneId: zoneB })).items.some(
        (row) => row.id === outsideLabTestId,
      ),
    ).toBe(true);
    expect((await getLabTest(db, adminId, mainLabTestId)).id).toBe(mainLabTestId);
    await expect(startLabTest(db, adminId, mainLabTestId, randomUUID())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("validates typed drafts, required values, and controlled transitions", async () => {
    const started = await startLabTest(db, labId, mainLabTestId, randomUUID());
    expect(started.status).toBe("IN_PROGRESS");
    await expect(startLabTest(db, labId, mainLabTestId, randomUUID())).rejects.toMatchObject({
      code: "INVALID_LAB_TRANSITION",
    });
    const byType = Object.fromEntries(
      started.parameters.map((parameter) => [parameter.resultType, parameter]),
    );
    await expect(
      saveLabResults(
        db,
        labId,
        mainLabTestId,
        { parameters: [{ parameterId: byType.NUMERIC.id, textValue: "wrong" }] },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "LAB_RESULT_INVALID" });
    await expect(
      saveLabResults(
        db,
        labId,
        mainLabTestId,
        { parameters: [{ parameterId: byType.NUMERIC.id, numericValue: "1.234" }] },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "LAB_RESULT_INVALID" });
    await expect(
      saveLabResults(
        db,
        labId,
        mainLabTestId,
        {
          parameters: [
            { parameterId: byType.NUMERIC.id, numericValue: "1" },
            { parameterId: byType.NUMERIC.id, numericValue: "2" },
          ],
        },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const partial = await saveLabResults(
      db,
      labId,
      mainLabTestId,
      {
        parameters: [
          {
            parameterId: byType.NUMERIC.id,
            numericValue: "999.12",
            numericQualifier: "GREATER_THAN",
          },
        ],
      },
      randomUUID(),
    );
    expect(partial.status).toBe("IN_PROGRESS");
    await expect(submitLabResults(db, labId, mainLabTestId, randomUUID())).rejects.toMatchObject({
      code: "LAB_RESULT_INCOMPLETE",
    });
    await expect(
      saveLabResults(
        db,
        adminId,
        mainLabTestId,
        { parameters: [{ parameterId: byType.TEXT.id, textValue: "Admin must not edit" }] },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const completeDraft = await saveLabResults(
      db,
      labId,
      mainLabTestId,
      {
        parameters: [
          { parameterId: byType.TEXT.id, textValue: "Observed text" },
          { parameterId: byType.BOOLEAN.id, booleanValue: false },
          { parameterId: byType.QUALITATIVE.id, qualitativeValue: "CLEAR" },
        ],
      },
      randomUUID(),
    );
    expect(completeDraft.status).toBe("RESULTS_ENTERED");
    await db.sample.update({
      where: { id: mainSampleId },
      data: { status: "REJECTED", rejectionReason: "Defensive transition test" },
    });
    await expect(submitLabResults(db, labId, mainLabTestId, randomUUID())).rejects.toMatchObject({
      code: "LAB_RESULT_INCOMPLETE",
    });
    await db.sample.update({
      where: { id: mainSampleId },
      data: { status: "ACCEPTED", rejectionReason: null },
    });
    const submitted = await submitLabResults(db, labId, mainLabTestId, randomUUID());
    expect(submitted.status).toBe("SUBMITTED_FOR_REVIEW");
    await expect(
      saveLabResults(
        db,
        labId,
        mainLabTestId,
        { parameters: [{ parameterId: byType.TEXT.id, textValue: "Late change" }] },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: "INVALID_LAB_TRANSITION" });
    await expect(completeLabTest(db, adminId, mainLabTestId, randomUUID())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await db.sample.update({
      where: { id: mainSampleId },
      data: { status: "REJECTED", rejectionReason: "Defensive completion test" },
    });
    await expect(completeLabTest(db, superId, mainLabTestId, randomUUID())).rejects.toMatchObject({
      code: "INVALID_LAB_TRANSITION",
    });
    await db.sample.update({
      where: { id: mainSampleId },
      data: { status: "ACCEPTED", rejectionReason: null },
    });
    const completed = await completeLabTest(db, superId, mainLabTestId, randomUUID());
    expect(completed.status).toBe("COMPLETED");
    expect(completed.timeline.map((event) => event.eventType)).toEqual(
      expect.arrayContaining([
        "LAB_TEST_CREATED",
        "LAB_TEST_STARTED",
        "LAB_RESULTS_SAVED",
        "LAB_RESULTS_SUBMITTED",
        "LAB_TEST_COMPLETED",
      ]),
    );
    await expect(completeLabTest(db, superId, mainLabTestId, randomUUID())).rejects.toMatchObject({
      code: "INVALID_LAB_TRANSITION",
    });
  });
});
