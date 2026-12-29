import "server-only";
import { operationalConfig } from "@/server/config";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Prisma, type PrismaClient } from "@/server/db/types";
import type { AccessDto, PermissionCode } from "@/contracts/access";
import { AppError } from "@/server/api/errors";
import { loadAccess } from "@/server/auth/access";
import { authorize } from "@/server/authorization/policy";
import { renderReportPdf } from "./pdf";
import {
  reportSnapshotSchema,
  type CustomerReportQuery,
  type ReportSnapshot,
  type StaffReportQuery,
} from "./schemas";
import { getReportStorage, type ReportStorage } from "./storage";

const reportInclude = {
  booking: {
    include: {
      serviceZone: true,
      customer: { include: { customerProfile: true } },
      items: { orderBy: { displayOrder: "asc" as const } },
    },
  },
  sample: true,
  currentVersion: {
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      verifiedBy: { select: { id: true, name: true, email: true } },
      publishedBy: { select: { id: true, name: true, email: true } },
    },
  },
  currentPublishedVersion: {
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      verifiedBy: { select: { id: true, name: true, email: true } },
      publishedBy: { select: { id: true, name: true, email: true } },
    },
  },
  versions: {
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      verifiedBy: { select: { id: true, name: true, email: true } },
      publishedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ versionNumber: "desc" as const }],
  },
  events: {
    include: { actor: { select: { id: true, name: true, email: true } } },
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
} satisfies Prisma.ReportInclude;

const sampleReportInclude = {
  booking: {
    include: { serviceZone: true, customer: { include: { customerProfile: true } } },
  },
  report: true,
  labTests: {
    include: {
      bookingItem: true,
      testVersion: { select: { versionNumber: true } },
      sampleContext: true,
      parameters: { orderBy: [{ displayOrder: "asc" as const }, { id: "asc" as const }] },
      result: { include: { parameters: true } },
    },
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
} satisfies Prisma.SampleInclude;

type ReportRecord = Prisma.ReportGetPayload<{ include: typeof reportInclude }>;
type SampleForReport = Prisma.SampleGetPayload<{ include: typeof sampleReportInclude }>;

async function reportActor(db: PrismaClient, staffId: string, permission: PermissionCode) {
  const actor = await loadAccess(db, staffId);
  authorize(actor, permission);
  return actor!;
}

function zoneIds(actor: AccessDto, requested?: string) {
  return actor.globalZoneAccess
    ? requested
      ? [requested]
      : undefined
    : actor.zones.map((zone) => zone.id).filter((id) => !requested || id === requested);
}

function reportScope(actor: AccessDto, requested?: string): Prisma.ReportWhereInput {
  const ids = zoneIds(actor, requested);
  return ids ? { booking: { is: { serviceZoneId: { in: ids } } } } : {};
}

function sampleScope(actor: AccessDto): Prisma.SampleWhereInput {
  const ids = zoneIds(actor);
  return ids ? { booking: { is: { serviceZoneId: { in: ids } } } } : {};
}

function formatAddressLine(snapshotRaw: unknown): string | null {
  if (!snapshotRaw || typeof snapshotRaw !== "object") return null;
  const a = snapshotRaw as Record<string, unknown>;
  const parts = [a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
  return parts.length > 0 ? parts.join(", ") : null;
}

function resolveSnapshotForRecord(
  record: ReportRecord,
  version: ReportRecord["versions"][number],
): ReportSnapshot {
  const parsed = reportSnapshotSchema.safeParse(version.snapshot);
  if (parsed.success) return parsed.data;

  const raw =
    version.snapshot && typeof version.snapshot === "object"
      ? (version.snapshot as Record<string, unknown>)
      : {};
  const lab = operationalConfig().lab;
  const bookingItems = Array.isArray(record.booking.items) ? record.booking.items : [];
  const firstTestName =
    (typeof raw.test === "string" && raw.test) ||
    bookingItems[0]?.testNameSnapshot ||
    `${record.sample.sampleTypeName} Analysis`;
  const firstTestCode = bookingItems[0]?.testCodeSnapshot || record.sample.sampleTypeCode;
  const resultText =
    typeof raw.result === "string" && raw.result.trim()
      ? raw.result.trim()
      : "Recorded summary parameter";
  const createdIso = (version.generatedAt ?? record.createdAt ?? new Date()).toISOString();

  return reportSnapshotSchema.parse({
    schemaVersion: 1,
    reportNumber: record.reportNumber,
    versionNumber: version.versionNumber,
    generatedAt: createdIso,
    isDemoSample: Boolean(raw.demo),
    laboratory: {
      name: "Bostaurus Lab",
      description: "Agricultural Laboratory Testing & Sample Management",
      address: lab.address,
      contact: lab.contact,
    },
    customer: {
      fullName:
        record.booking.customer.customerProfile?.fullName ??
        record.booking.customer.name,
      email: record.booking.customer.customerProfile?.email ?? record.booking.customer.email ?? null,
      phone:
        record.booking.customer.phone ??
        ((record.booking.addressSnapshot as { phone?: string | null } | null)?.phone ?? null),
      companyName: record.booking.customer.customerProfile?.companyName ?? null,
      address: formatAddressLine(record.booking.addressSnapshot),
    },
    booking: {
      bookingNumber: record.booking.bookingNumber,
      createdAt: record.booking.createdAt.toISOString(),
    },
    sample: {
      sampleIdentifier: record.sample.sampleIdentifier,
      accessionNumber: record.sample.accessionNumber ?? record.sample.sampleIdentifier,
      barcode: record.sample.barcode ?? record.sample.sampleIdentifier,
      sampleTypeCode: record.sample.sampleTypeCode,
      sampleTypeName: record.sample.sampleTypeName,
      specimenContainer: null,
      receivedQuantity: record.sample.receivedQuantity?.toString() ?? null,
      quantityUnit: record.sample.quantityUnit ?? null,
      condition: record.sample.condition ?? "GOOD",
      collectedAt: record.sample.collectedAt?.toISOString() ?? null,
      receivedAt: (record.sample.receivedAt ?? record.createdAt).toISOString(),
      acceptedAt: (record.sample.receivedAt ?? record.sample.updatedAt ?? record.createdAt).toISOString(),
    },
    tests: [
      {
        labTestId: `${record.id}-summary`,
        testCode: firstTestCode,
        testName: firstTestName,
        testVersion: 1,
        completedAt: (version.publishedAt ?? version.generatedAt ?? record.createdAt).toISOString(),
        results: [
          {
            parameterCode: "SUMMARY",
            parameterName: `${firstTestName} Assessment`,
            resultType: "TEXT",
            displayValue: resultText,
            numericValue: null,
            numericQualifier: null,
            textValue: resultText,
            booleanValue: null,
            qualitativeValue: null,
            unit: null,
            referenceMin: null,
            referenceMax: null,
            referenceText: "Per Bostaurus lab SOP",
            displayOrder: 1,
          },
        ],
      },
    ],
  });
}

function versionDto(version: ReportRecord["versions"][number], record?: ReportRecord) {
  return {
    id: version.id,
    versionNumber: version.versionNumber,
    status: version.status,
    snapshot: record ? resolveSnapshotForRecord(record, version) : reportSnapshotSchema.parse(version.snapshot),
    storage: {
      provider: version.storageProvider,
      mimeType: version.mimeType,
      fileSize: version.fileSize,
      checksumSha256: version.checksumSha256,
    },
    amendmentReason: version.amendmentReason,
    generatedAt: version.generatedAt,
    verifiedAt: version.verifiedAt,
    publishedAt: version.publishedAt,
    createdBy: version.createdBy,
    verifiedBy: version.verifiedBy,
    publishedBy: version.publishedBy,
  };
}

function assertReportIntegrity(record: ReportRecord) {
  const versionIds = new Set(record.versions.map((version) => version.id));
  if (
    record.sample.bookingId !== record.bookingId ||
    (record.currentVersion && record.currentVersion.reportId !== record.id) ||
    (record.currentPublishedVersion && record.currentPublishedVersion.reportId !== record.id) ||
    record.events.some(
      (event) => event.reportId !== record.id || !versionIds.has(event.reportVersionId),
    )
  )
    throw new AppError("INTERNAL_ERROR");
}

function reportDto(record: ReportRecord) {
  assertReportIntegrity(record);
  const current = record.currentVersion
    ? versionDto(record.currentVersion as ReportRecord["versions"][number], record)
    : null;
  const published = record.currentPublishedVersion
    ? versionDto(record.currentPublishedVersion as ReportRecord["versions"][number], record)
    : null;
  return {
    id: record.id,
    reportNumber: record.reportNumber,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    booking: { id: record.booking.id, bookingNumber: record.booking.bookingNumber },
    customer: {
      id: record.booking.customer.id,
      fullName: record.booking.customer.customerProfile?.fullName ?? record.booking.customer.name,
    },
    zone: {
      id: record.booking.serviceZone.id,
      code: record.booking.serviceZone.code,
      name: record.booking.serviceZone.name,
    },
    sample: {
      id: record.sample.id,
      sampleIdentifier: record.sample.sampleIdentifier,
      accessionNumber: record.sample.accessionNumber,
      sampleTypeCode: record.sample.sampleTypeCode,
      sampleTypeName: record.sample.sampleTypeName,
    },
    currentVersion: current,
    currentPublishedVersion: published,
    versions: record.versions.map((v) => versionDto(v, record)),
    timeline: record.events.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      notes: event.notes,
      createdAt: event.createdAt,
      actor: event.actor,
      reportVersionId: event.reportVersionId,
    })),
  };
}

function customerReportDto(record: ReportRecord) {
  assertReportIntegrity(record);
  const published = record.currentPublishedVersion;
  if (!published || published.status !== "PUBLISHED") throw new AppError("INTERNAL_ERROR");
  return {
    id: record.id,
    reportNumber: record.reportNumber,
    status: "PUBLISHED" as const,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    booking: { id: record.booking.id, bookingNumber: record.booking.bookingNumber },
    sample: {
      id: record.sample.id,
      sampleIdentifier: record.sample.sampleIdentifier,
      accessionNumber: record.sample.accessionNumber,
      sampleTypeCode: record.sample.sampleTypeCode,
      sampleTypeName: record.sample.sampleTypeName,
    },
    currentPublishedVersion: {
      id: published.id,
      versionNumber: published.versionNumber,
      status: published.status,
      snapshot: resolveSnapshotForRecord(record, published as ReportRecord["versions"][number]),
      publishedAt: published.publishedAt,
    },
  };
}

function resultDisplay(result: {
  numericValue: Prisma.Decimal | null;
  numericQualifier: "LESS_THAN" | "GREATER_THAN" | null;
  textValue: string | null;
  booleanValue: boolean | null;
  qualitativeValue: string | null;
}) {
  if (result.numericValue !== null)
    return `${result.numericQualifier === "LESS_THAN" ? "<" : result.numericQualifier === "GREATER_THAN" ? ">" : ""}${result.numericValue.toString()}`;
  if (result.textValue !== null) return result.textValue;
  if (result.booleanValue !== null) return result.booleanValue ? "Yes" : "No";
  if (result.qualitativeValue !== null) return result.qualitativeValue;
  throw new AppError("REPORT_NOT_ELIGIBLE");
}

function assertEligible(sample: SampleForReport) {
  if (
    sample.status !== "ACCEPTED" ||
    !sample.accessionNumber ||
    !sample.barcode ||
    !sample.labTests.length ||
    sample.labTests.some(
      (test) =>
        test.status !== "COMPLETED" ||
        !test.completedAt ||
        !test.result?.completedAt ||
        !test.sampleContext ||
        test.bookingItem.bookingId !== sample.bookingId,
    )
  )
    throw new AppError("REPORT_NOT_ELIGIBLE");
  for (const test of sample.labTests) {
    const values = new Map(
      test.result!.parameters.map((value) => [value.labTestParameterId, value]),
    );
    if (
      test.parameters.some((parameter) => parameter.isRequiredSnapshot && !values.has(parameter.id))
    )
      throw new AppError("REPORT_NOT_ELIGIBLE");
  }
}

function snapshotFor(
  sample: SampleForReport,
  reportNumber: string,
  versionNumber: number,
  generatedAt: Date,
): ReportSnapshot {
  assertEligible(sample);
  const context = sample.labTests[0].sampleContext!;
  const lab = operationalConfig().lab;
  const snapshot = {
    schemaVersion: 1 as const,
    reportNumber,
    versionNumber,
    generatedAt: generatedAt.toISOString(),
    laboratory: {
      name: "Bostaurus Lab" as const,
      description: "Agricultural Laboratory Testing & Sample Management",
      address: lab.address,
      contact: lab.contact,
    },
    customer: {
      fullName: sample.booking.customer.customerProfile?.fullName ?? sample.booking.customer.name,
      email: sample.booking.customer.customerProfile?.email ?? sample.booking.customer.email ?? null,
      phone:
        ((sample.booking.addressSnapshot as { phone?: string | null } | null)?.phone ??
          sample.booking.customer.phone ??
          null),
      companyName: sample.booking.customer.customerProfile?.companyName ?? null,
      address: formatAddressLine(sample.booking.addressSnapshot),
    },
    booking: {
      bookingNumber: sample.booking.bookingNumber,
      createdAt: sample.booking.createdAt.toISOString(),
    },
    sample: {
      sampleIdentifier: context.sampleIdentifier,
      accessionNumber: context.accessionNumber,
      barcode: context.barcode,
      sampleTypeCode: context.sampleTypeCode,
      sampleTypeName: context.sampleTypeName,
      specimenContainer: context.specimenContainer,
      receivedQuantity: context.receivedQuantity?.toString() ?? null,
      quantityUnit: context.quantityUnit,
      condition: context.condition,
      collectedAt: context.collectedAt?.toISOString() ?? null,
      receivedAt: context.receivedAt.toISOString(),
      acceptedAt: context.acceptedAt.toISOString(),
    },
    tests: sample.labTests.map((test) => {
      const values = new Map(
        test.result!.parameters.map((value) => [value.labTestParameterId, value]),
      );
      const methodRef =
        test.bookingItem.definitionSnapshot &&
        typeof test.bookingItem.definitionSnapshot === "object" &&
        "methodReference" in test.bookingItem.definitionSnapshot &&
        typeof test.bookingItem.definitionSnapshot.methodReference === "string"
          ? test.bookingItem.definitionSnapshot.methodReference
          : null;
      return {
        labTestId: test.id,
        testCode: test.bookingItem.testCodeSnapshot,
        testName: test.bookingItem.testNameSnapshot,
        testVersion: test.testVersion.versionNumber,
        completedAt: test.completedAt!.toISOString(),
        methodReference: methodRef,
        notes: sample.notes ?? null,
        results: test.parameters.map((parameter) => {
          const value = values.get(parameter.id);
          if (!value && parameter.isRequiredSnapshot) throw new AppError("REPORT_NOT_ELIGIBLE");
          return {
            parameterCode: parameter.codeSnapshot,
            parameterName: parameter.nameSnapshot,
            resultType: parameter.resultTypeSnapshot,
            displayValue: value ? resultDisplay(value) : "Not reported",
            numericValue: value?.numericValue?.toString() ?? null,
            numericQualifier: value?.numericQualifier ?? null,
            textValue: value?.textValue ?? null,
            booleanValue: value?.booleanValue ?? null,
            qualitativeValue: value?.qualitativeValue ?? null,
            unit: parameter.unitSnapshot,
            referenceMin: parameter.referenceMin?.toString() ?? null,
            referenceMax: parameter.referenceMax?.toString() ?? null,
            referenceText: parameter.referenceText,
            displayOrder: parameter.displayOrder,
          };
        }),
      };
    }),
  };
  return reportSnapshotSchema.parse(snapshot);
}

function fileMetadata(bytes: Uint8Array) {
  return {
    mimeType: "application/pdf",
    fileSize: bytes.byteLength,
    checksumSha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

function storageKey(
  reportNumber: string,
  versionNumber: number,
  stage: "generated" | "verified" | "published" = "generated",
) {
  return `reports/${reportNumber}/version-${versionNumber}-${stage}-${randomUUID()}.pdf`;
}

async function safelyPut(storage: ReportStorage, key: string, bytes: Uint8Array) {
  try {
    await storage.put(key, bytes, "application/pdf");
  } catch {
    throw new AppError("REPORT_FILE_UNAVAILABLE");
  }
}

async function deleteUnreferencedFile(db: PrismaClient, storage: ReportStorage, key: string) {
  try {
    const referenced = await db.reportVersion.count({
      where: { storageProvider: storage.provider, storageKey: key },
    });
    if (!referenced) await storage.delete(key).catch(() => undefined);
  } catch {
    // On an ambiguous database outcome, retaining an orphan is safer than deleting a committed file.
  }
}

function assertStorageProvider(
  version: { storageProvider: "LOCAL" | "S3" },
  storage: ReportStorage,
) {
  if (version.storageProvider !== storage.provider) throw new AppError("REPORT_FILE_UNAVAILABLE");
}

async function createVersion(
  db: PrismaClient,
  staffId: string,
  sampleId: string,
  requestId: string,
  amendmentReason: string | null,
  expectedReportId?: string,
  storage: ReportStorage = getReportStorage(),
) {
  const actor = await reportActor(db, staffId, "REPORT:GENERATE");
  let storedKey: string | null = null;
  try {
    return await db.$transaction(
      async (tx) => {
        await tx.$lock(`report-sample:${sampleId}`);
        const sample = await tx.sample.findFirst({
          where: { id: sampleId, ...sampleScope(actor) },
          include: sampleReportInclude,
        });
        if (!sample) throw new AppError("NOT_FOUND");
        assertEligible(sample);
        let report = await tx.report.findUnique({ where: { sampleId } });
        if (expectedReportId && report?.id !== expectedReportId) throw new AppError("NOT_FOUND");
        if (!report) {
          if (amendmentReason) throw new AppError("INVALID_REPORT_TRANSITION");
          const seqNum = await tx.$nextSequence("ReportNumberSequence");
          const reportNumber = `BL-RPT-${new Date().getUTCFullYear()}-${String(seqNum).padStart(6, "0")}`;
          report = await tx.report.create({
            data: { reportNumber, bookingId: sample.bookingId, sampleId },
          });
        }
        const existingVersions = await tx.reportVersion.findMany({
          where: { reportId: report.id },
          orderBy: { versionNumber: "desc" },
        });
        if (!amendmentReason && existingVersions.length) {
          const existing = await tx.report.findUniqueOrThrow({
            where: { id: report.id },
            include: reportInclude,
          });
          return reportDto(existing);
        }
        if (amendmentReason) {
          if (!existingVersions.some((version) => version.status === "PUBLISHED"))
            throw new AppError("INVALID_REPORT_TRANSITION");
          const latest = existingVersions[0];
          if (latest && !["PUBLISHED", "SUPERSEDED"].includes(latest.status))
            throw new AppError("INVALID_REPORT_TRANSITION");
        }
        const versionNumber = (existingVersions[0]?.versionNumber ?? 0) + 1;
        if (versionNumber > 1 && !amendmentReason) throw new AppError("INVALID_REPORT_TRANSITION");
        const generatedAt = new Date();
        const snapshot = snapshotFor(sample, report.reportNumber, versionNumber, generatedAt);
        const bytes = await renderReportPdf(snapshot, {
          verifiedBy: null,
          verifiedAt: null,
          publishedAt: null,
        });
        const key = storageKey(report.reportNumber, versionNumber);
        await safelyPut(storage, key, bytes);
        storedKey = key;
        const metadata = fileMetadata(bytes);
        const version = await tx.reportVersion.create({
          data: {
            reportId: report.id,
            versionNumber,
            status: "AWAITING_VERIFICATION",
            snapshotSchemaVersion: 1,
            snapshot,
            storageProvider: storage.provider,
            storageKey: key,
            ...metadata,
            amendmentReason,
            createdByUserId: staffId,
            generatedAt,
          },
        });
        await tx.report.update({
          where: { id: report.id },
          data: { status: "AWAITING_VERIFICATION", currentVersionId: version.id },
        });
        const action = versionNumber === 1 ? "REPORT_GENERATED" : "REPORT_AMENDMENT_CREATED";
        await tx.reportEvent.create({
          data: {
            reportId: report.id,
            reportVersionId: version.id,
            actorUserId: staffId,
            eventType: action,
            toStatus: "AWAITING_VERIFICATION",
            notes: amendmentReason,
          },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: staffId,
            action,
            resourceType: "Report",
            resourceId: report.id,
            zoneId: sample.booking.serviceZoneId,
            requestId,
            metadata: { reportVersionId: version.id, versionNumber },
          },
        });
        return reportDto(
          await tx.report.findUniqueOrThrow({ where: { id: report.id }, include: reportInclude }),
        );
      },
      { maxWait: 30000, timeout: 120000 },
    );
  } catch (error) {
    if (storedKey) await deleteUnreferencedFile(db, storage, storedKey);
    throw error;
  }
}

export async function generateReport(
  db: PrismaClient,
  staffId: string,
  sampleId: string,
  requestId: string,
  storage?: ReportStorage,
) {
  return createVersion(db, staffId, sampleId, requestId, null, undefined, storage);
}

export async function amendReport(
  db: PrismaClient,
  staffId: string,
  reportId: string,
  reason: string,
  requestId: string,
  storage?: ReportStorage,
) {
  const visible = await visibleStaffReport(db, staffId, reportId, "REPORT:GENERATE");
  return createVersion(db, staffId, visible.sampleId, requestId, reason, reportId, storage);
}

async function visibleStaffReport(
  db: PrismaClient,
  staffId: string,
  reportId: string,
  permission: PermissionCode,
) {
  const actor = await reportActor(db, staffId, permission);
  const report = await db.report.findFirst({
    where: { id: reportId, ...reportScope(actor) },
    include: reportInclude,
  });
  if (!report) throw new AppError("NOT_FOUND");
  return report;
}

async function lockedReport(tx: Prisma.TransactionClient, reportId: string, actor: AccessDto) {
  await tx.$lock(`report:${reportId}`);
  const report = await tx.report.findFirst({
    where: { id: reportId, ...reportScope(actor) },
    include: reportInclude,
  });
  if (!report) throw new AppError("NOT_FOUND");
  return report;
}

export async function verifyReport(
  db: PrismaClient,
  staffId: string,
  reportId: string,
  requestId: string,
  storage: ReportStorage = getReportStorage(),
) {
  const actor = await reportActor(db, staffId, "REPORT:VERIFY");
  let stagedKey: string | null = null;
  let previousKey: string | null = null;
  try {
    const result = await db.$transaction(
      async (tx) => {
        const report = await lockedReport(tx, reportId, actor);
        const version = report.currentVersion;
        if (!version || version.status !== "AWAITING_VERIFICATION")
          throw new AppError("INVALID_REPORT_TRANSITION");
        assertStorageProvider(version, storage);
        const now = new Date();
        const snapshot = reportSnapshotSchema.parse(version.snapshot);
        const bytes = await renderReportPdf(snapshot, {
          verifiedBy: actor.name,
          verifiedAt: now,
          publishedAt: null,
        });
        const key = storageKey(report.reportNumber, version.versionNumber, "verified");
        await safelyPut(storage, key, bytes);
        stagedKey = key;
        previousKey = version.storageKey;
        await tx.reportVersion.update({
          where: { id: version.id },
          data: {
            status: "VERIFIED",
            storageKey: key,
            verifiedByUserId: staffId,
            verifiedAt: now,
            ...fileMetadata(bytes),
          },
        });
        await tx.report.update({ where: { id: report.id }, data: { status: "VERIFIED" } });
        await tx.reportEvent.create({
          data: {
            reportId: report.id,
            reportVersionId: version.id,
            actorUserId: staffId,
            eventType: "REPORT_VERIFIED",
            fromStatus: "AWAITING_VERIFICATION",
            toStatus: "VERIFIED",
          },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: staffId,
            action: "REPORT_VERIFIED",
            resourceType: "Report",
            resourceId: report.id,
            zoneId: report.booking.serviceZoneId,
            requestId,
            metadata: { reportVersionId: version.id, versionNumber: version.versionNumber },
          },
        });
        return reportDto(
          await tx.report.findUniqueOrThrow({ where: { id: report.id }, include: reportInclude }),
        );
      },
      { maxWait: 30000, timeout: 120000 },
    );
    if (previousKey && previousKey !== stagedKey)
      await storage.delete(previousKey).catch(() => undefined);
    return result;
  } catch (error) {
    if (stagedKey) await deleteUnreferencedFile(db, storage, stagedKey);
    throw error;
  }
}

export async function publishReport(
  db: PrismaClient,
  staffId: string,
  reportId: string,
  requestId: string,
  storage: ReportStorage = getReportStorage(),
) {
  const actor = await reportActor(db, staffId, "REPORT:PUBLISH");
  let stagedKey: string | null = null;
  let previousKey: string | null = null;
  try {
    const result = await db.$transaction(
      async (tx) => {
        const report = await lockedReport(tx, reportId, actor);
        const version = report.currentVersion;
        if (!version || version.status !== "VERIFIED" || !version.verifiedAt || !version.verifiedBy)
          throw new AppError("INVALID_REPORT_TRANSITION");
        assertStorageProvider(version, storage);
        const now = new Date();
        const snapshot = reportSnapshotSchema.parse(version.snapshot);
        const bytes = await renderReportPdf(snapshot, {
          verifiedBy: version.verifiedBy.name,
          verifiedAt: version.verifiedAt,
          publishedAt: now,
        });
        const key = storageKey(report.reportNumber, version.versionNumber, "published");
        await safelyPut(storage, key, bytes);
        stagedKey = key;
        previousKey = version.storageKey;
        if (report.currentPublishedVersion && report.currentPublishedVersion.id !== version.id) {
          const previous = report.currentPublishedVersion;
          await tx.reportVersion.update({
            where: { id: previous.id },
            data: { status: "SUPERSEDED" },
          });
          await tx.reportEvent.create({
            data: {
              reportId: report.id,
              reportVersionId: previous.id,
              actorUserId: staffId,
              eventType: "REPORT_VERSION_SUPERSEDED",
              fromStatus: "PUBLISHED",
              toStatus: "SUPERSEDED",
            },
          });
        }
        await tx.reportVersion.update({
          where: { id: version.id },
          data: {
            status: "PUBLISHED",
            storageKey: key,
            publishedByUserId: staffId,
            publishedAt: now,
            ...fileMetadata(bytes),
          },
        });
        await tx.report.update({
          where: { id: report.id },
          data: {
            status: "PUBLISHED",
            currentVersionId: version.id,
            currentPublishedVersionId: version.id,
          },
        });
        await tx.reportEvent.create({
          data: {
            reportId: report.id,
            reportVersionId: version.id,
            actorUserId: staffId,
            eventType: "REPORT_PUBLISHED",
            fromStatus: "VERIFIED",
            toStatus: "PUBLISHED",
          },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: staffId,
            action: "REPORT_PUBLISHED",
            resourceType: "Report",
            resourceId: report.id,
            zoneId: report.booking.serviceZoneId,
            requestId,
            metadata: { reportVersionId: version.id, versionNumber: version.versionNumber },
          },
        });
        const bookingSamples = await tx.sample.findMany({
          where: { bookingId: report.bookingId, status: { not: "REJECTED" } },
          select: { id: true, report: { select: { status: true } } },
        });
        if (
          bookingSamples.length > 0 &&
          bookingSamples.every((s) => s.id === report.sampleId || s.report?.status === "PUBLISHED") &&
          ["CONFIRMED", "IN_PROGRESS"].includes(report.booking.status)
        ) {
          await tx.booking.update({
            where: { id: report.bookingId },
            data: { status: "COMPLETED" },
          });
        }
        return reportDto(
          await tx.report.findUniqueOrThrow({ where: { id: report.id }, include: reportInclude }),
        );
      },
      { maxWait: 30000, timeout: 120000 },
    );
    if (previousKey && previousKey !== stagedKey)
      await storage.delete(previousKey).catch(() => undefined);
    return result;
  } catch (error) {
    if (stagedKey) await deleteUnreferencedFile(db, storage, stagedKey);
    throw error;
  }
}

function staffWhere(actor: AccessDto, query: StaffReportQuery): Prisma.ReportWhereInput {
  const queueStatus = query.queue && query.queue !== "READY_TO_GENERATE" ? query.queue : undefined;
  return {
    ...reportScope(actor, query.zoneId),
    ...(query.status ? { status: query.status } : {}),
    ...(queueStatus ? { status: queueStatus } : {}),
    ...(query.search
      ? {
          OR: [
            { reportNumber: { contains: query.search, mode: "insensitive" } },
            { booking: { is: { bookingNumber: { contains: query.search, mode: "insensitive" } } } },
            {
              sample: { is: { accessionNumber: { contains: query.search, mode: "insensitive" } } },
            },
            { sample: { is: { sampleTypeName: { contains: query.search, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
}

const readyWhere: Prisma.SampleWhereInput = {
  status: "ACCEPTED",
  accessionNumber: { not: null },
  barcode: { not: null },
  report: { is: null },
  labTests: {
    some: {},
    every: {
      status: "COMPLETED",
      completedAt: { not: null },
      sampleContext: { isNot: null },
      result: { is: { completedAt: { not: null } } },
    },
  },
};

export async function listStaffReports(db: PrismaClient, staffId: string, query: StaffReportQuery) {
  const actor = await reportActor(db, staffId, "REPORT:VIEW");
  if (query.queue === "READY_TO_GENERATE") {
    const accessible = zoneIds(actor, query.zoneId);
    const where: Prisma.SampleWhereInput = {
      ...readyWhere,
      ...(accessible ? { booking: { is: { serviceZoneId: { in: accessible } } } } : {}),
      ...(query.search
        ? {
            OR: [
              { accessionNumber: { contains: query.search, mode: "insensitive" } },
              { sampleIdentifier: { contains: query.search, mode: "insensitive" } },
              { sampleTypeName: { contains: query.search, mode: "insensitive" } },
              {
                booking: { is: { bookingNumber: { contains: query.search, mode: "insensitive" } } },
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      db.sample.findMany({
        where,
        include: {
          booking: { include: { serviceZone: true } },
          labTests: { select: { id: true } },
        },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.sample.count({ where }),
    ]);
    return {
      items: [],
      readySamples: rows.map((sample) => ({
        id: sample.id,
        accessionNumber: sample.accessionNumber,
        sampleTypeName: sample.sampleTypeName,
        booking: { id: sample.booking.id, bookingNumber: sample.booking.bookingNumber },
        zone: sample.booking.serviceZone,
        completedTestCount: sample.labTests.length,
      })),
      pagination: { page: query.page, pageSize: query.pageSize, total },
    };
  }
  const where = staffWhere(actor, query);
  const [rows, total] = await Promise.all([
    db.report.findMany({
      where,
      include: reportInclude,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.report.count({ where }),
  ]);
  return {
    items: rows.map((row) => reportDto(row)),
    readySamples: [],
    pagination: { page: query.page, pageSize: query.pageSize, total },
  };
}

export async function getStaffReport(db: PrismaClient, staffId: string, reportId: string) {
  return reportDto(await visibleStaffReport(db, staffId, reportId, "REPORT:VIEW"));
}

export async function listCustomerReports(
  db: PrismaClient,
  customerId: string,
  query: CustomerReportQuery,
) {
  const where: Prisma.ReportWhereInput = {
    booking: { is: { customerUserId: customerId } },
    currentPublishedVersionId: { not: null },
    currentPublishedVersion: { is: { status: "PUBLISHED" } },
  };
  const [rows, total] = await Promise.all([
    db.report.findMany({
      where,
      include: reportInclude,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.report.count({ where }),
  ]);
  return {
    items: rows.map(customerReportDto),
    pagination: { page: query.page, pageSize: query.pageSize, total },
  };
}

export async function getCustomerReport(db: PrismaClient, customerId: string, reportId: string) {
  const report = await db.report.findFirst({
    where: {
      id: reportId,
      booking: { is: { customerUserId: customerId } },
      currentPublishedVersionId: { not: null },
      currentPublishedVersion: { is: { status: "PUBLISHED" } },
    },
    include: reportInclude,
  });
  if (!report) throw new AppError("NOT_FOUND");
  return customerReportDto(report);
}

async function checkedFile(
  storage: ReportStorage,
  version: { storageProvider: "LOCAL" | "S3"; storageKey: string; checksumSha256: string },
) {
  const isBundledDemo =
    version.storageProvider === "LOCAL" &&
    /^reports\/demo\/DEMO-RPT-2026-00[1-5]\.pdf$/.test(version.storageKey);
  if (version.storageProvider !== storage.provider && !isBundledDemo) {
    throw new AppError("REPORT_FILE_UNAVAILABLE");
  }
  try {
    const bytes =
      isBundledDemo && storage.provider !== "LOCAL"
        ? new Uint8Array(
            await readFile(
              path.join(process.cwd(), "assets", "demo-reports", path.basename(version.storageKey)),
            ),
          )
        : await storage.get(version.storageKey);
    const checksum = createHash("sha256").update(bytes).digest("hex");
    if (checksum !== version.checksumSha256) throw new AppError("REPORT_FILE_UNAVAILABLE");
    return bytes;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("REPORT_FILE_UNAVAILABLE");
  }
}

export async function getStaffReportFile(
  db: PrismaClient,
  staffId: string,
  reportId: string,
  versionId?: string,
  storage: ReportStorage = getReportStorage(),
) {
  const report = await visibleStaffReport(db, staffId, reportId, "REPORT:VIEW");
  assertReportIntegrity(report);
  const version = versionId
    ? report.versions.find((item) => item.id === versionId)
    : report.currentVersion;
  if (!version) throw new AppError("NOT_FOUND");

  const isBundledDemo =
    version.storageProvider === "LOCAL" &&
    /^reports\/demo\/DEMO-RPT-2026-00[1-5]\.pdf$/.test(version.storageKey);

  const bytes = isBundledDemo
    ? await renderReportPdf(resolveSnapshotForRecord(report, version as ReportRecord["versions"][number]), {
        verifiedBy: version.verifiedBy?.name ?? "Authorized Reviewer",
        verifiedAt: version.verifiedAt,
        publishedAt: version.publishedAt,
      })
    : await checkedFile(storage, version);

  return {
    bytes,
    filename: `${report.reportNumber}-v${version.versionNumber}.pdf`,
    mimeType: version.mimeType,
  };
}

export async function getCustomerReportFile(
  db: PrismaClient,
  customerId: string,
  reportId: string,
  requestId: string,
  storage: ReportStorage = getReportStorage(),
) {
  const report = await db.report.findFirst({
    where: {
      id: reportId,
      booking: { is: { customerUserId: customerId } },
      currentPublishedVersion: { is: { status: "PUBLISHED" } },
    },
    include: reportInclude,
  });
  if (!report) throw new AppError("NOT_FOUND");
  assertReportIntegrity(report);
  const version = report.currentPublishedVersion;
  if (!version || version.status !== "PUBLISHED") throw new AppError("NOT_FOUND");

  const isBundledDemo =
    version.storageProvider === "LOCAL" &&
    /^reports\/demo\/DEMO-RPT-2026-00[1-5]\.pdf$/.test(version.storageKey);

  const bytes = isBundledDemo
    ? await renderReportPdf(resolveSnapshotForRecord(report, version as ReportRecord["versions"][number]), {
        verifiedBy: version.verifiedBy?.name ?? "Authorized Reviewer",
        verifiedAt: version.verifiedAt,
        publishedAt: version.publishedAt,
      })
    : await checkedFile(storage, version);

  await db.auditLog.create({
    data: {
      actorUserId: customerId,
      action: "REPORT_DOWNLOADED",
      resourceType: "Report",
      resourceId: report.id,
      zoneId: report.booking.serviceZoneId,
      requestId,
      metadata: { reportVersionId: version.id, versionNumber: version.versionNumber },
    },
  });
  return {
    bytes,
    filename: `${report.reportNumber}-v${version.versionNumber}.pdf`,
    mimeType: version.mimeType,
  };
}
