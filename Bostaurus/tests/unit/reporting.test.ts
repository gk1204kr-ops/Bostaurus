import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { renderReportPdf } from "@/server/modules/reporting/pdf";
import { reportSnapshotSchema, type ReportSnapshot } from "@/server/modules/reporting/schemas";
import { getReportStorage, LocalReportStorage } from "@/server/modules/reporting/storage";

const snapshot: ReportSnapshot = {
  schemaVersion: 1,
  reportNumber: "BL-RPT-2026-000001",
  versionNumber: 1,
  generatedAt: "2026-09-28T10:00:00.000Z",
  laboratory: {
    name: "Bostaurus Lab",
    description: "Agricultural Laboratory Testing & Sample Management",
    address: "Pune, Maharashtra",
    contact: "support@example.test",
  },
  customer: { fullName: "Test Customer" },
  booking: { bookingNumber: "BST-00000001" },
  sample: {
    sampleIdentifier: "SAMPLE-001",
    accessionNumber: "BL-ACC-2026-000001",
    barcode: "BL-ACC-2026-000001",
    sampleTypeCode: "SOIL",
    sampleTypeName: "Soil",
    specimenContainer: "Sealed bag",
    receivedQuantity: "250",
    quantityUnit: "g",
    condition: "ACCEPTABLE",
    collectedAt: "2026-09-27T08:00:00.000Z",
    receivedAt: "2026-09-28T08:00:00.000Z",
    acceptedAt: "2026-09-28T08:15:00.000Z",
  },
  tests: [
    {
      labTestId: "lab-test-1",
      testCode: "PH",
      testName: "Soil pH",
      testVersion: 1,
      completedAt: "2026-09-28T09:30:00.000Z",
      results: [
        {
          parameterCode: "PH_VALUE",
          parameterName: "pH value",
          resultType: "NUMERIC",
          displayValue: "<6.5",
          numericValue: "6.5",
          numericQualifier: "LESS_THAN",
          textValue: null,
          booleanValue: null,
          qualitativeValue: null,
          unit: null,
          referenceMin: "6.0",
          referenceMax: "7.5",
          referenceText: null,
          displayOrder: 1,
        },
      ],
    },
  ],
};

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

describe("reporting", () => {
  it("validates a complete immutable snapshot", () => {
    expect(reportSnapshotSchema.parse(snapshot)).toEqual(snapshot);
    expect(() => reportSnapshotSchema.parse({ ...snapshot, tests: [] })).toThrow();
    expect(() => reportSnapshotSchema.parse({ ...snapshot, schemaVersion: 2 })).toThrow();
  });

  it("renders a real PDF with stable report metadata", async () => {
    const multilingualSnapshot: ReportSnapshot = {
      ...snapshot,
      customer: { fullName: "Test Customer / परीक्षण ग्राहक" },
      tests: snapshot.tests.map((test) => ({
        ...test,
        testName: "Soil pH / मृदा परीक्षण",
        results: test.results.map((result) => ({
          ...result,
          parameterName: `मिट्टी अम्लता ${"LONGTOKEN".repeat(30)}`,
        })),
      })),
    };
    const bytes = await renderReportPdf(multilingualSnapshot, {
      verifiedBy: "Super Admin",
      verifiedAt: new Date("2026-09-28T10:30:00.000Z"),
      publishedAt: new Date("2026-09-28T11:00:00.000Z"),
    });
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(2_000);
  });

  it("stores private local files and rejects traversal", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "bostaurus-report-"));
    temporaryRoots.push(root);
    const storage = new LocalReportStorage(root);
    const key = "reports/BL-RPT-2026-000001/version-1.pdf";
    await storage.put(key, new Uint8Array([1, 2, 3]));
    expect(await storage.get(key)).toEqual(new Uint8Array([1, 2, 3]));
    expect(await readFile(path.join(root, key))).toEqual(Buffer.from([1, 2, 3]));
    await expect(storage.put(key, new Uint8Array([9]))).rejects.toMatchObject({ code: "EEXIST" });
    expect(await storage.get(key)).toEqual(new Uint8Array([1, 2, 3]));
    await expect(storage.get("reports/../secret.pdf")).rejects.toThrow(
      "Invalid private report storage key",
    );
    await storage.delete(key);
    await expect(storage.get(key)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rejects unsafe keys and existing directory junctions", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "bostaurus-report-root-"));
    const outside = await mkdtemp(path.join(os.tmpdir(), "bostaurus-report-outside-"));
    temporaryRoots.push(root, outside);
    const storage = new LocalReportStorage(root);
    for (const key of [
      "../report.pdf",
      "/reports/report.pdf",
      "reports//report.pdf",
      "reports/./report.pdf",
      "reports\\report\\file.pdf",
      "reports/report/file.txt",
    ])
      await expect(storage.put(key, new Uint8Array([1]))).rejects.toThrow(
        "Invalid private report storage key",
      );

    await mkdir(path.join(root, "reports"));
    await symlink(outside, path.join(root, "reports", "linked"), "junction");
    await expect(storage.put("reports/linked/version-1.pdf", new Uint8Array([1]))).rejects.toThrow(
      "Invalid private report storage directory",
    );
    await expect(readFile(path.join(outside, "version-1.pdf"))).rejects.toMatchObject({
      code: "ENOENT",
    });

    await writeFile(path.join(root, "reports", "not-a-directory"), "sentinel");
    await expect(
      storage.put("reports/not-a-directory/version-1.pdf", new Uint8Array([1])),
    ).rejects.toThrow("Invalid private report storage directory");
  });

  it("requires object storage in production", () => {
    expect(() =>
      getReportStorage({ APP_ENV: "production", REPORT_STORAGE_PROVIDER: "local" }),
    ).toThrow("Production report storage must use the S3 adapter");
  });
});
