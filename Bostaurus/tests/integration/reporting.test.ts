import "dotenv/config";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/server/db/types";
import {
  amendReport,
  generateReport,
  getCustomerReport,
  getCustomerReportFile,
  getStaffReportFile,
  listCustomerReports,
  listStaffReports,
  publishReport,
  verifyReport,
} from "@/server/modules/reporting/service";
import type { ReportStorage } from "@/server/modules/reporting/storage";

class MemoryReportStorage implements ReportStorage {
  readonly provider = "LOCAL" as const;
  readonly files = new Map<string, Uint8Array>();

  async put(key: string, bytes: Uint8Array) {
    this.files.set(key, new Uint8Array(bytes));
  }

  async get(key: string) {
    const bytes = this.files.get(key);
    if (!bytes) throw new Error("missing file");
    return new Uint8Array(bytes);
  }

  async delete(key: string) {
    this.files.delete(key);
  }
}

const nonce = randomBytes(6).toString("hex").toUpperCase();
const storage = new MemoryReportStorage();
let mismatchedStorageWrites = 0;
const mismatchedStorage: ReportStorage = {
  provider: "S3",
  async put() {
    mismatchedStorageWrites++;
  },
  async get() {
    throw new Error("not used");
  },
  async delete() {},
};
const created = {
  zones: [] as string[],
  customers: [] as string[],
  addresses: [] as string[],
  bookings: [] as string[],
  items: [] as string[],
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
let parameterId = "";
let ownerAId = "";
let ownerBId = "";
let mainSampleId = "";
let concurrentSampleId = "";
let outsideSampleId = "";
let incompleteSampleId = "";

async function createCustomer(zoneId: string, label: string) {
  const customer = await db.user.create({
    data: {
      phone: `+917${String(randomBytes(4).readUInt32BE(0)).padStart(9, "0").slice(0, 9)}`,
      name: `Phase 11 ${label}`,
      accountType: "CUSTOMER",
      isStaff: false,
      customerProfile: { create: { fullName: `Phase 11 ${label}` } },
    },
  });
  created.customers.push(customer.id);
  const address = await db.address.create({
    data: {
      userId: customer.id,
      recipientName: customer.name,
      addressLine1: "Report verification farm",
      city: "Pune",
      state: "Maharashtra",
      postalCode: zoneId === zoneA ? "411061" : "560061",
      isDefault: true,
    },
  });
  created.addresses.push(address.id);
  return { customer, address, zoneId };
}

async function createSample(
  owner: Awaited<ReturnType<typeof createCustomer>>,
  suffix: string,
  complete: boolean,
  testCount = 1,
) {
  const booking = await db.booking.create({
    data: {
      bookingNumber: `BST-${String(randomBytes(4).readUInt32BE(0) % 100_000_000).padStart(8, "0")}`,
      customerUserId: owner.customer.id,
      serviceZoneId: owner.zoneId,
      sourceAddressId: owner.address.id,
      addressSnapshot: {
        schemaVersion: 1,
        recipientName: owner.customer.name,
        addressLine1: "Report verification farm",
        city: "Pune",
        state: "Maharashtra",
        postalCode: owner.zoneId === zoneA ? "411061" : "560061",
        country: "IN",
      },
      status: "CONFIRMED",
      subtotal: "400.00",
      discountAmount: "0.00",
      total: "400.00",
      currency: "INR",
      idempotencyKey: randomUUID(),
      requestFingerprint: randomUUID(),
      confirmedAt: new Date(),
    },
  });
  created.bookings.push(booking.id);
  const items = [];
  for (let index = 0; index < testCount; index++) {
    const item = await db.bookingItem.create({
      data: {
        bookingId: booking.id,
        testId,
        testVersionId: versionId,
        testCodeSnapshot: `P11TEST${index + 1}`,
        testNameSnapshot: `Phase 11 report test ${index + 1}`,
        definitionSnapshot: { schemaVersion: 1, frozen: true },
        unitPrice: "200.00",
        currency: "INR",
        displayOrder: index,
      },
    });
    created.items.push(item.id);
    items.push(item);
  }
  const now = new Date();
  const sample = await db.sample.create({
    data: {
      bookingId: booking.id,
      bookingItemId: items[0].id,
      sampleIdentifier: `P11-SAMPLE-${nonce}-${suffix}`,
      sampleTypeCode: `P11SOIL${nonce}`,
      sampleTypeName: "Phase 11 soil",
      specimenContainer: "Sealed pouch",
      requiredQuantity: "100.000",
      receivedQuantity: "100.000",
      quantityUnit: "g",
      collectedAt: new Date(now.getTime() - 7_200_000),
      receivedAt: new Date(now.getTime() - 3_600_000),
      condition: "ACCEPTABLE",
      accessionNumber: `P11-ACC-${nonce}-${suffix}`,
      barcode: `P11-ACC-${nonce}-${suffix}`,
      status: "ACCEPTED",
    },
  });
  created.samples.push(sample.id);

  for (const [index, item] of items.entries()) {
    const labTest = await db.labTest.create({
      data: {
        bookingItemId: item.id,
        sampleId: sample.id,
        testId,
        testVersionId: versionId,
        status: complete ? "COMPLETED" : "IN_PROGRESS",
        startedAt: new Date(now.getTime() - 2_400_000),
        submittedAt: complete ? new Date(now.getTime() - 1_800_000) : null,
        completedAt: complete ? new Date(now.getTime() - 1_200_000 + index) : null,
      },
    });
    if (!complete) continue;
    await db.labTestSampleContext.create({
      data: {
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
        collectedAt: sample.collectedAt,
        receivedAt: sample.receivedAt!,
        acceptedAt: new Date(now.getTime() - 3_000_000),
        metadata: { schemaVersion: 1 },
      },
    });
    const parameter = await db.labTestParameter.create({
      data: {
        labTestId: labTest.id,
        parameterDefinitionId: parameterId,
        codeSnapshot: `P11PARAM${nonce}`,
        nameSnapshot: "Available nutrient",
        resultTypeSnapshot: "NUMERIC",
        unitSnapshot: "mg/kg",
        isRequiredSnapshot: true,
        decimalPrecision: 2,
        referenceMin: "1.0000",
        referenceMax: "20.0000",
        displayOrder: 1,
      },
    });
    const result = await db.labResult.create({
      data: {
        labTestId: labTest.id,
        submittedAt: new Date(now.getTime() - 1_800_000),
        completedAt: new Date(now.getTime() - 1_200_000 + index),
      },
    });
    await db.labResultParameter.create({
      data: {
        labResultId: result.id,
        labTestParameterId: parameter.id,
        numericValue: `${7.25 + index}`,
        numericQualifier: index === 0 ? "LESS_THAN" : null,
      },
    });
  }
  return sample;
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
    db.zone.create({ data: { code: `P11A${nonce}`, name: `Phase 11 A ${nonce}` } }),
    db.zone.create({ data: { code: `P11B${nonce}`, name: `Phase 11 B ${nonce}` } }),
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
    data: { code: `P11CAT${nonce}`, name: "Phase 11 category" },
  });
  categoryId = category.id;
  const sampleType = await db.sampleType.create({
    data: { code: `P11SOIL${nonce}`, name: "Phase 11 soil", defaultUnit: "g" },
  });
  sampleTypeId = sampleType.id;
  const test = await db.test.create({
    data: { code: `P11TEST${nonce}`, name: "Phase 11 test", categoryId },
  });
  testId = test.id;
  const version = await db.testVersion.create({
    data: {
      testId,
      versionNumber: 1,
      sampleTypeId,
      status: "PUBLISHED",
      methodReference: "BST-P11",
      publishedAt: new Date(),
    },
  });
  versionId = version.id;
  const parameter = await db.parameterDefinition.create({
    data: {
      code: `P11PARAM${nonce}`,
      name: "Available nutrient",
      defaultUnit: "mg/kg",
      resultType: "NUMERIC",
    },
  });
  parameterId = parameter.id;
  created.parameters.push(parameter.id);
  await db.testParameter.create({
    data: {
      testVersionId: versionId,
      parameterDefinitionId: parameter.id,
      unit: "mg/kg",
      referenceMin: "1",
      referenceMax: "20",
      decimalPrecision: 2,
      isRequired: true,
    },
  });
  const ownerA = await createCustomer(zoneA, "Customer A");
  const ownerB = await createCustomer(zoneB, "Customer B");
  ownerAId = ownerA.customer.id;
  ownerBId = ownerB.customer.id;
  mainSampleId = (await createSample(ownerA, "MAIN", true, 2)).id;
  concurrentSampleId = (await createSample(ownerA, "CONCURRENT", true)).id;
  outsideSampleId = (await createSample(ownerB, "OUTSIDE", true)).id;
  incompleteSampleId = (await createSample(ownerA, "INCOMPLETE", false)).id;
}, 180_000);

afterAll(async () => {
  if (!db) return;
  await db.report.updateMany({
    where: { sampleId: { in: created.samples } },
    data: { status: "DRAFT", currentVersionId: null, currentPublishedVersionId: null },
  });
  await db.reportEvent.deleteMany({
    where: { report: { is: { sampleId: { in: created.samples } } } },
  });
  await db.reportVersion.deleteMany({
    where: { report: { is: { sampleId: { in: created.samples } } } },
  });
  await db.report.deleteMany({ where: { sampleId: { in: created.samples } } });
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
  await db.auditLog.deleteMany({ where: { zoneId: { in: created.zones } } });
  await db.sample.deleteMany({ where: { id: { in: created.samples } } });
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
}, 180_000);

describe.sequential("Phase 11 reporting workflow", () => {
  it("rejects incomplete samples and enforces generation RBAC", async () => {
    await expect(
      generateReport(db, labId, incompleteSampleId, `p11-${nonce}-incomplete`, storage),
    ).rejects.toMatchObject({ code: "REPORT_NOT_ELIGIBLE" });
    await expect(
      generateReport(db, adminId, mainSampleId, `p11-${nonce}-admin`, storage),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("generates one sample-level v1 safely and keeps drafts customer-hidden", async () => {
    const generated = await Promise.all([
      generateReport(db, labId, mainSampleId, `p11-${nonce}-generate-a`, storage),
      generateReport(db, labId, mainSampleId, `p11-${nonce}-generate-b`, storage),
    ]);
    expect(new Set(generated.map((report) => report.id)).size).toBe(1);
    expect(generated[0].currentVersion?.snapshot.tests).toHaveLength(2);
    expect(generated[0].currentVersion?.snapshot.tests[0].results[0].displayValue).toBe("<7.25");
    expect(await db.reportVersion.count({ where: { reportId: generated[0].id } })).toBe(1);
    expect(storage.files.size).toBe(1);
    expect((await listCustomerReports(db, ownerAId, { page: 1, pageSize: 20 })).items).toEqual([]);
    await expect(getCustomerReport(db, ownerAId, generated[0].id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      verifyReport(db, labId, generated[0].id, randomUUID(), storage),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("enforces zone scope while Super Admin retains global report access", async () => {
    const [outside, concurrent] = await Promise.all([
      generateReport(db, superId, outsideSampleId, `p11-${nonce}-outside`, storage),
      generateReport(db, labId, concurrentSampleId, `p11-${nonce}-concurrent`, storage),
    ]);
    expect(outside.reportNumber).not.toBe(concurrent.reportNumber);
    const adminReports = await listStaffReports(db, adminId, { page: 1, pageSize: 100 });
    expect(adminReports.items.some((report) => report.id === outside.id)).toBe(false);
    expect(adminReports.items.some((report) => report.id === concurrent.id)).toBe(true);
    const superReports = await listStaffReports(db, superId, {
      page: 1,
      pageSize: 100,
      zoneId: zoneB,
    });
    expect(superReports.items.some((report) => report.id === outside.id)).toBe(true);
    expect(
      await db.report.count({
        where: { sampleId: { in: [outsideSampleId, concurrentSampleId] } },
      }),
    ).toBe(2);
  });

  it("verifies, publishes, protects downloads, and preserves the frozen v1 snapshot", async () => {
    const report = await db.report.findUniqueOrThrow({ where: { sampleId: mainSampleId } });
    await expect(
      publishReport(db, superId, report.id, randomUUID(), storage),
    ).rejects.toMatchObject({
      code: "INVALID_REPORT_TRANSITION",
    });
    await expect(
      verifyReport(db, superId, report.id, randomUUID(), mismatchedStorage),
    ).rejects.toMatchObject({ code: "REPORT_FILE_UNAVAILABLE" });
    expect(mismatchedStorageWrites).toBe(0);
    await verifyReport(db, superId, report.id, `p11-${nonce}-verify-v1`, storage);
    await expect(verifyReport(db, superId, report.id, randomUUID(), storage)).rejects.toMatchObject(
      {
        code: "INVALID_REPORT_TRANSITION",
      },
    );
    await expect(
      publishReport(db, adminId, report.id, `p11-${nonce}-admin-publish`, storage),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      publishReport(db, labId, report.id, `p11-${nonce}-lab-publish`, storage),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const published = await publishReport(
      db,
      superId,
      report.id,
      `p11-${nonce}-publish-v1`,
      storage,
    );
    expect(published.currentPublishedVersion?.versionNumber).toBe(1);
    const customerList = await listCustomerReports(db, ownerAId, { page: 1, pageSize: 20 });
    expect(customerList.items.map((item) => item.id)).toContain(report.id);
    await expect(getCustomerReport(db, ownerBId, report.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      getCustomerReportFile(
        db,
        ownerBId,
        report.id,
        `p11-${nonce}-other-customer-download`,
        storage,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    const downloaded = await getCustomerReportFile(
      db,
      ownerAId,
      report.id,
      `p11-${nonce}-download-v1`,
      storage,
    );
    expect(Buffer.from(downloaded.bytes).subarray(0, 5).toString()).toBe("%PDF-");
    expect(downloaded.filename).toMatch(/-v1\.pdf$/);

    const v1 = await db.reportVersion.findFirstOrThrow({
      where: { reportId: report.id, versionNumber: 1 },
    });
    const storedV1 = await storage.get(v1.storageKey);
    expect(v1.storageProvider).toBe(storage.provider);
    expect(v1.fileSize).toBe(storedV1.byteLength);
    expect(v1.checksumSha256).toBe(createHash("sha256").update(storedV1).digest("hex"));
    expect(Buffer.from(downloaded.bytes)).toEqual(Buffer.from(storedV1));
    const v1Snapshot = structuredClone(v1.snapshot);
    const firstLabResult = await db.labResultParameter.findFirstOrThrow({
      where: { labResult: { is: { labTest: { is: { sampleId: mainSampleId } } } } },
    });
    await db.labResultParameter.update({
      where: { id: firstLabResult.id },
      data: { numericValue: "12.50", numericQualifier: "GREATER_THAN" },
    });
    await db.bookingItem.updateMany({
      where: { bookingId: report.bookingId },
      data: { testNameSnapshot: "Updated source test name" },
    });
    expect((await db.reportVersion.findUniqueOrThrow({ where: { id: v1.id } })).snapshot).toEqual(
      v1Snapshot,
    );
  });

  it("publishes amendment v2 without replacing customer v1 early or deleting history", async () => {
    const report = await db.report.findUniqueOrThrow({ where: { sampleId: mainSampleId } });
    const amended = await amendReport(
      db,
      labId,
      report.id,
      "Corrected result after controlled laboratory review",
      `p11-${nonce}-amend`,
      storage,
    );
    expect(amended.currentVersion?.versionNumber).toBe(2);
    expect(amended.currentVersion?.amendmentReason).toContain("Corrected result");
    expect(amended.currentPublishedVersion?.versionNumber).toBe(1);
    const customerBeforeV2Publication = await getCustomerReport(db, ownerAId, report.id);
    expect(customerBeforeV2Publication.currentPublishedVersion?.versionNumber).toBe(1);
    expect("currentVersion" in customerBeforeV2Publication).toBe(false);
    expect("versions" in customerBeforeV2Publication).toBe(false);
    expect(storage.files.size).toBeGreaterThanOrEqual(3);

    await verifyReport(db, superId, report.id, `p11-${nonce}-verify-v2`, storage);
    const published = await publishReport(
      db,
      superId,
      report.id,
      `p11-${nonce}-publish-v2`,
      storage,
    );
    expect(published.currentPublishedVersion?.versionNumber).toBe(2);
    expect(published.versions?.find((version) => version.versionNumber === 1)?.status).toBe(
      "SUPERSEDED",
    );
    expect(published.versions).toHaveLength(2);
    const oldFile = await getStaffReportFile(
      db,
      superId,
      report.id,
      published.versions?.find((version) => version.versionNumber === 1)?.id,
      storage,
    );
    expect(oldFile.filename).toMatch(/-v1\.pdf$/);
    const customerFile = await getCustomerReportFile(
      db,
      ownerAId,
      report.id,
      `p11-${nonce}-download-v2`,
      storage,
    );
    expect(customerFile.filename).toMatch(/-v2\.pdf$/);
    expect(published.timeline?.map((event) => event.eventType)).toEqual(
      expect.arrayContaining([
        "REPORT_GENERATED",
        "REPORT_VERIFIED",
        "REPORT_PUBLISHED",
        "REPORT_AMENDMENT_CREATED",
        "REPORT_VERSION_SUPERSEDED",
      ]),
    );
  });
});
