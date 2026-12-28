import "server-only";
import { Prisma, type PrismaClient } from "@/server/db/types";
import type { PermissionCode } from "@/contracts/access";
import { AppError } from "@/server/api/errors";
import { parseInput } from "@/server/api/validation";
import { loadAccess } from "@/server/auth/access";
import { authorize } from "@/server/authorization/policy";
import { bookingDefinitionSnapshotSchema } from "@/server/modules/booking/schemas";
import {
  labSampleMetadataSchema,
  saveLabResultsSchema,
  type LabTestQuery,
  type SaveLabResultsInput,
} from "./schemas";

const labTestInclude = {
  bookingItem: {
    include: {
      booking: {
        include: { serviceZone: true, customer: { include: { customerProfile: true } } },
      },
    },
  },
  testVersion: { select: { id: true, versionNumber: true } },
  sample: true,
  sampleContext: true,
  parameters: {
    include: { resultParameters: true },
    orderBy: [{ displayOrder: "asc" as const }, { id: "asc" as const }],
  },
  result: { include: { parameters: true } },
  events: {
    include: { actor: { select: { id: true, name: true, email: true } } },
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
} satisfies Prisma.LabTestInclude;

type LabTestRecord = Prisma.LabTestGetPayload<{ include: typeof labTestInclude }>;

function resultValue(parameter: LabTestRecord["parameters"][number]) {
  const value = parameter.resultParameters[0];
  if (!value) return null;
  return {
    id: value.id,
    numericValue: value.numericValue?.toString() ?? null,
    numericQualifier: value.numericQualifier,
    textValue: value.textValue,
    booleanValue: value.booleanValue,
    qualitativeValue: value.qualitativeValue,
    updatedAt: value.updatedAt,
  };
}

function labTestDto(record: LabTestRecord) {
  const booking = record.bookingItem.booking;
  return {
    id: record.id,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    startedAt: record.startedAt,
    submittedAt: record.submittedAt,
    completedAt: record.completedAt,
    booking: { id: booking.id, bookingNumber: booking.bookingNumber },
    bookingItem: {
      id: record.bookingItem.id,
      testId: record.testId,
      testVersionId: record.testVersionId,
      testCode: record.bookingItem.testCodeSnapshot,
      testName: record.bookingItem.testNameSnapshot,
      testVersion: record.testVersion.versionNumber,
    },
    customer: {
      id: booking.customer.id,
      fullName: booking.customer.customerProfile?.fullName ?? booking.customer.name,
    },
    zone: {
      id: booking.serviceZone.id,
      code: booking.serviceZone.code,
      name: booking.serviceZone.name,
    },
    sample: {
      id: record.sample.id,
      sampleIdentifier: record.sample.sampleIdentifier,
      accessionNumber: record.sample.accessionNumber,
      barcode: record.sample.barcode,
      status: record.sample.status,
    },
    sampleContext: record.sampleContext
      ? {
          ...record.sampleContext,
          requiredQuantity: record.sampleContext.requiredQuantity?.toString() ?? null,
          receivedQuantity: record.sampleContext.receivedQuantity?.toString() ?? null,
        }
      : null,
    parameters: record.parameters.map((parameter) => ({
      id: parameter.id,
      parameterDefinitionId: parameter.parameterDefinitionId,
      code: parameter.codeSnapshot,
      name: parameter.nameSnapshot,
      resultType: parameter.resultTypeSnapshot,
      unit: parameter.unitSnapshot,
      isRequired: parameter.isRequiredSnapshot,
      decimalPrecision: parameter.decimalPrecision,
      referenceMin: parameter.referenceMin?.toString() ?? null,
      referenceMax: parameter.referenceMax?.toString() ?? null,
      referenceText: parameter.referenceText,
      displayOrder: parameter.displayOrder,
      value: resultValue(parameter),
    })),
    result: record.result
      ? {
          id: record.result.id,
          revision: record.result.revision,
          submittedAt: record.result.submittedAt,
          completedAt: record.result.completedAt,
          updatedAt: record.result.updatedAt,
        }
      : null,
    timeline: record.events.map((event) => ({
      id: event.id,
      eventType: event.eventType,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      notes: event.notes,
      createdAt: event.createdAt,
      actor: event.actor,
    })),
  };
}

async function labActor(db: PrismaClient, staffId: string, permission: PermissionCode) {
  const actor = await loadAccess(db, staffId);
  authorize(actor, permission);
  return actor!;
}

function accessibleZoneIds(actor: Awaited<ReturnType<typeof labActor>>, zoneId?: string) {
  return actor.globalZoneAccess
    ? zoneId
      ? [zoneId]
      : undefined
    : actor.zones.map((zone) => zone.id).filter((id) => !zoneId || id === zoneId);
}

function labZoneWhere(
  actor: Awaited<ReturnType<typeof labActor>>,
  zoneId?: string,
): Prisma.LabTestWhereInput {
  const ids = accessibleZoneIds(actor, zoneId);
  return ids ? { bookingItem: { is: { booking: { is: { serviceZoneId: { in: ids } } } } } } : {};
}

function sampleZoneWhere(actor: Awaited<ReturnType<typeof labActor>>): Prisma.SampleWhereInput {
  const ids = accessibleZoneIds(actor);
  return ids ? { booking: { is: { serviceZoneId: { in: ids } } } } : {};
}

function metadataFor(
  sample: {
    booking: { shipment: Prisma.ShipmentGetPayload<Record<string, never>> | null };
  },
  definition: ReturnType<typeof bookingDefinitionSnapshotSchema.parse>,
) {
  const shipment = sample.booking.shipment;
  return labSampleMetadataSchema.parse({
    schemaVersion: 1,
    shipment: shipment
      ? {
          flow: shipment.flow,
          status: shipment.status,
          courierProvider: shipment.courierProvider,
          trackingNumber: shipment.trackingNumber,
          pickupReference: shipment.pickupReference,
          dispatchedAt: shipment.dispatchedAt?.toISOString() ?? null,
          deliveredAt: shipment.deliveredAt?.toISOString() ?? null,
        }
      : null,
    testSpecific: {
      sampleInstructions: definition.sampleInstructions,
      customerInstructions: definition.customerInstructions,
      methodReference: definition.methodReference,
    },
  });
}

export async function createLabTestForAcceptedSampleTransaction(
  tx: Prisma.TransactionClient,
  sampleId: string,
  actorUserId: string,
  acceptedAt: Date,
  requestId: string,
  bookingItemId?: string,
) {
  const sample = await tx.sample.findUnique({
    where: { id: sampleId },
    include: { booking: { include: { shipment: true } }, bookingItem: true },
  });
  if (
    !sample ||
    sample.status !== "ACCEPTED" ||
    !sample.accessionNumber ||
    !sample.barcode ||
    !sample.receivedAt ||
    !sample.condition
  )
    throw new AppError("LAB_TEST_NOT_READY");
  const target = bookingItemId
    ? await tx.bookingItem.findUnique({ where: { id: bookingItemId } })
    : sample.bookingItem;
  if (!target || target.bookingId !== sample.bookingId) throw new AppError("LAB_TEST_NOT_READY");
  const definition = bookingDefinitionSnapshotSchema.parse(target.definitionSnapshot);
  if (definition.sampleType.code !== sample.sampleTypeCode)
    throw new AppError("LAB_TEST_NOT_READY");
  if (definition.parameters.some((parameter) => (parameter.decimalPrecision ?? 0) > 6))
    throw new AppError("LAB_TEST_NOT_READY");
  const unique = { bookingItemId_sampleId: { bookingItemId: target.id, sampleId } };
  const existing = await tx.labTest.findUnique({ where: unique, include: labTestInclude });
  if (existing) return existing;
  const definitions = await tx.parameterDefinition.findMany({
    where: {
      OR: [
        {
          id: {
            in: definition.parameters.flatMap((parameter) =>
              parameter.parameterDefinitionId ? [parameter.parameterDefinitionId] : [],
            ),
          },
        },
        {
          code: {
            in: definition.parameters.flatMap((parameter) =>
              parameter.parameterDefinitionId ? [] : [parameter.code],
            ),
          },
        },
      ],
    },
    select: { id: true, code: true },
  });
  const definitionIds = new Map(definitions.map((parameter) => [parameter.id, parameter]));
  const definitionCodes = new Map(definitions.map((parameter) => [parameter.code, parameter]));
  const resolvedDefinitions = definition.parameters.map((parameter) =>
    parameter.parameterDefinitionId
      ? definitionIds.get(parameter.parameterDefinitionId)
      : definitionCodes.get(parameter.code),
  );
  if (resolvedDefinitions.some((parameter) => !parameter)) throw new AppError("LAB_TEST_NOT_READY");
  const created = await tx.labTest.create({
    data: {
      bookingItemId: target.id,
      sampleId,
      testId: target.testId,
      testVersionId: target.testVersionId,
      sampleContext: {
        create: {
          sampleId,
          metadataSchemaVersion: 1,
          sampleIdentifier: sample.sampleIdentifier,
          accessionNumber: sample.accessionNumber,
          barcode: sample.barcode,
          sampleTypeCode: sample.sampleTypeCode,
          sampleTypeName: sample.sampleTypeName,
          specimenContainer: sample.specimenContainer,
          requiredQuantity: sample.requiredQuantity,
          quantityUnit: sample.quantityUnit,
          receivedQuantity: sample.receivedQuantity,
          condition: sample.condition,
          collectionRequirements: sample.collectionRequirements,
          collectedAt: sample.collectedAt,
          receivedAt: sample.receivedAt,
          acceptedAt,
          metadata: metadataFor(sample, definition),
        },
      },
      parameters: {
        createMany: {
          data: definition.parameters.map((parameter, index) => ({
            parameterDefinitionId: resolvedDefinitions[index]!.id,
            codeSnapshot: parameter.code,
            nameSnapshot: parameter.name,
            resultTypeSnapshot: parseResultType(parameter.resultType),
            unitSnapshot: parameter.unit,
            isRequiredSnapshot: parameter.isRequired,
            decimalPrecision: parameter.decimalPrecision,
            referenceMin: parameter.referenceMin,
            referenceMax: parameter.referenceMax,
            referenceText: parameter.referenceText,
            displayOrder: parameter.displayOrder,
          })),
        },
      },
      result: { create: {} },
      events: {
        create: {
          actorUserId,
          eventType: "LAB_TEST_CREATED",
          toStatus: "QUEUED",
          notes: sample.accessionNumber,
          createdAt: acceptedAt,
        },
      },
    },
    include: labTestInclude,
  });
  await tx.auditLog.create({
    data: {
      actorUserId,
      action: "LAB_TEST_CREATED",
      resourceType: "LabTest",
      resourceId: created.id,
      zoneId: sample.booking.serviceZoneId,
      requestId,
      metadata: { sampleId, bookingItemId: target.id },
    },
  });
  return created;
}

function parseResultType(value: string) {
  if (!["NUMERIC", "TEXT", "BOOLEAN", "QUALITATIVE"].includes(value))
    throw new AppError("LAB_TEST_NOT_READY");
  return value as "NUMERIC" | "TEXT" | "BOOLEAN" | "QUALITATIVE";
}

export async function ensureLabTestForAcceptedSample(
  db: PrismaClient,
  staffId: string,
  sampleId: string,
  requestId: string,
  bookingItemId?: string,
) {
  const actor = await labActor(db, staffId, "LAB_TEST:START");
  return db.$transaction(
    async (tx) => {
      await tx.$lock(`lab-sample:${sampleId}`);
      const visible = await tx.sample.findFirst({
        where: { id: sampleId, ...sampleZoneWhere(actor) },
      });
      if (!visible) throw new AppError("NOT_FOUND");
      return createLabTestForAcceptedSampleTransaction(
        tx,
        sampleId,
        staffId,
        new Date(),
        requestId,
        bookingItemId,
      );
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

function dateRange(query: LabTestQuery) {
  if (!query.dateFrom && !query.dateTo) return undefined;
  const range: Prisma.DateTimeFilter = {};
  if (query.dateFrom) range.gte = new Date(`${query.dateFrom}T00:00:00.000Z`);
  if (query.dateTo) {
    const end = new Date(`${query.dateTo}T00:00:00.000Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    range.lt = end;
  }
  return range;
}

export async function listLabTests(db: PrismaClient, staffId: string, query: LabTestQuery) {
  const actor = await labActor(db, staffId, "LAB_TEST:VIEW");
  const where: Prisma.LabTestWhereInput = {
    ...labZoneWhere(actor, query.zoneId),
    ...(query.status ? { status: query.status } : {}),
    ...(dateRange(query) ? { createdAt: dateRange(query) } : {}),
    ...(query.search
      ? {
          OR: [
            {
              sampleContext: {
                is: { accessionNumber: { contains: query.search, mode: "insensitive" } },
              },
            },
            {
              sampleContext: {
                is: { sampleIdentifier: { contains: query.search, mode: "insensitive" } },
              },
            },
            {
              sampleContext: {
                is: { barcode: { contains: query.search, mode: "insensitive" } },
              },
            },
            {
              sampleContext: {
                is: { sampleTypeName: { contains: query.search, mode: "insensitive" } },
              },
            },
            {
              bookingItem: {
                is: { testCodeSnapshot: { contains: query.search, mode: "insensitive" } },
              },
            },
            {
              bookingItem: {
                is: { testNameSnapshot: { contains: query.search, mode: "insensitive" } },
              },
            },
            {
              bookingItem: {
                is: {
                  booking: {
                    is: { bookingNumber: { contains: query.search, mode: "insensitive" } },
                  },
                },
              },
            },
          ],
        }
      : {}),
  };
  const [rows, total] = await db.$transaction([
    db.labTest.findMany({
      where,
      include: labTestInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.labTest.count({ where }),
  ]);
  return {
    items: rows.map(labTestDto),
    pagination: { page: query.page, pageSize: query.pageSize, total },
  };
}

async function visibleLabTest(
  db: PrismaClient,
  staffId: string,
  id: string,
  permission: PermissionCode,
) {
  const actor = await labActor(db, staffId, permission);
  const record = await db.labTest.findFirst({
    where: { id, ...labZoneWhere(actor) },
    include: labTestInclude,
  });
  if (!record) throw new AppError("NOT_FOUND");
  return { actor, record };
}

export async function getLabTest(db: PrismaClient, staffId: string, id: string) {
  return labTestDto((await visibleLabTest(db, staffId, id, "LAB_TEST:VIEW")).record);
}

async function lockedLabTest(
  tx: Prisma.TransactionClient,
  id: string,
  zoneWhere: Prisma.LabTestWhereInput,
) {
  await tx.$lock(`lab-test:${id}`);
  const record = await tx.labTest.findFirst({
    where: { id, ...zoneWhere },
    include: labTestInclude,
  });
  if (!record) throw new AppError("NOT_FOUND");
  return record;
}

async function recordAction(
  tx: Prisma.TransactionClient,
  record: LabTestRecord,
  actorUserId: string,
  action: string,
  toStatus: LabTestRecord["status"],
  requestId: string,
) {
  await tx.labTestEvent.create({
    data: {
      labTestId: record.id,
      actorUserId,
      eventType: action,
      fromStatus: record.status,
      toStatus,
    },
  });
  await tx.auditLog.create({
    data: {
      actorUserId,
      action,
      resourceType: "LabTest",
      resourceId: record.id,
      zoneId: record.bookingItem.booking.serviceZoneId,
      requestId,
      metadata: { fromStatus: record.status, toStatus },
    },
  });
}

export async function startLabTest(
  db: PrismaClient,
  staffId: string,
  id: string,
  requestId: string,
) {
  const actor = await labActor(db, staffId, "LAB_TEST:START");
  return db.$transaction(
    async (tx) => {
      const record = await lockedLabTest(tx, id, labZoneWhere(actor));
      if (record.status !== "QUEUED" || record.sample.status !== "ACCEPTED")
        throw new AppError("INVALID_LAB_TRANSITION");
      const now = new Date();
      if (record.bookingItem.booking.status === "CONFIRMED") {
        await tx.booking.update({
          where: { id: record.bookingItem.bookingId },
          data: { status: "IN_PROGRESS" },
        });
      }
      await recordAction(tx, record, staffId, "LAB_TEST_STARTED", "IN_PROGRESS", requestId);
      return labTestDto(
        await tx.labTest.update({
          where: { id },
          data: { status: "IN_PROGRESS", startedAt: now },
          include: labTestInclude,
        }),
      );
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

function valueData(
  definition: LabTestRecord["parameters"][number],
  input: SaveLabResultsInput["parameters"][number],
) {
  const supplied = [
    input.numericValue,
    input.textValue,
    input.booleanValue,
    input.qualitativeValue,
  ].filter((value) => value !== undefined);
  if (supplied.length !== 1) throw new AppError("LAB_RESULT_INVALID");
  if (definition.resultTypeSnapshot === "NUMERIC") {
    if (
      input.numericValue === undefined ||
      input.textValue !== undefined ||
      input.booleanValue !== undefined ||
      input.qualitativeValue !== undefined
    )
      throw new AppError("LAB_RESULT_INVALID");
    const decimals = input.numericValue.split(".")[1]?.length ?? 0;
    if (definition.decimalPrecision !== null && decimals > definition.decimalPrecision)
      throw new AppError("LAB_RESULT_INVALID");
    return {
      numericValue: new Prisma.Decimal(input.numericValue),
      numericQualifier: input.numericQualifier ?? null,
      textValue: null,
      booleanValue: null,
      qualitativeValue: null,
    };
  }
  if (input.numericQualifier) throw new AppError("LAB_RESULT_INVALID");
  if (definition.resultTypeSnapshot === "TEXT" && input.textValue !== undefined)
    return {
      numericValue: null,
      numericQualifier: null,
      textValue: input.textValue,
      booleanValue: null,
      qualitativeValue: null,
    };
  if (definition.resultTypeSnapshot === "BOOLEAN" && input.booleanValue !== undefined)
    return {
      numericValue: null,
      numericQualifier: null,
      textValue: null,
      booleanValue: input.booleanValue,
      qualitativeValue: null,
    };
  if (definition.resultTypeSnapshot === "QUALITATIVE" && input.qualitativeValue !== undefined)
    return {
      numericValue: null,
      numericQualifier: null,
      textValue: null,
      booleanValue: null,
      qualitativeValue: input.qualitativeValue,
    };
  throw new AppError("LAB_RESULT_INVALID");
}

async function requiredComplete(tx: Prisma.TransactionClient, labTestId: string) {
  const missing = await tx.labTestParameter.count({
    where: { labTestId, isRequiredSnapshot: true, resultParameters: { none: {} } },
  });
  return missing === 0;
}

export async function saveLabResults(
  db: PrismaClient,
  staffId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(saveLabResultsSchema, raw);
  const actor = await labActor(db, staffId, "LAB_RESULT:EDIT");
  return db.$transaction(
    async (tx) => {
      const record = await lockedLabTest(tx, id, labZoneWhere(actor));
      if (
        !["IN_PROGRESS", "RESULTS_ENTERED"].includes(record.status) ||
        record.sample.status !== "ACCEPTED"
      )
        throw new AppError("INVALID_LAB_TRANSITION");
      if (!record.result) throw new AppError("LAB_TEST_NOT_READY");
      const definitions = new Map(record.parameters.map((parameter) => [parameter.id, parameter]));
      for (const parameter of input.parameters) {
        const definition = definitions.get(parameter.parameterId);
        if (!definition) throw new AppError("LAB_RESULT_INVALID");
        const data = valueData(definition, parameter);
        await tx.labResultParameter.upsert({
          where: {
            labResultId_labTestParameterId: {
              labResultId: record.result.id,
              labTestParameterId: definition.id,
            },
          },
          create: { labResultId: record.result.id, labTestParameterId: definition.id, ...data },
          update: data,
        });
      }
      const complete = await requiredComplete(tx, id);
      const toStatus = complete ? "RESULTS_ENTERED" : "IN_PROGRESS";
      await recordAction(tx, record, staffId, "LAB_RESULTS_SAVED", toStatus, requestId);
      await tx.labTest.update({ where: { id }, data: { status: toStatus } });
      return labTestDto(
        await tx.labTest.findUniqueOrThrow({ where: { id }, include: labTestInclude }),
      );
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

export async function submitLabResults(
  db: PrismaClient,
  staffId: string,
  id: string,
  requestId: string,
) {
  const actor = await labActor(db, staffId, "LAB_RESULT:SUBMIT");
  return db.$transaction(
    async (tx) => {
      const record = await lockedLabTest(tx, id, labZoneWhere(actor));
      if (
        record.status !== "RESULTS_ENTERED" ||
        record.sample.status !== "ACCEPTED" ||
        !(await requiredComplete(tx, id))
      )
        throw new AppError("LAB_RESULT_INCOMPLETE");
      const now = new Date();
      await recordAction(
        tx,
        record,
        staffId,
        "LAB_RESULTS_SUBMITTED",
        "SUBMITTED_FOR_REVIEW",
        requestId,
      );
      await tx.labResult.update({ where: { labTestId: id }, data: { submittedAt: now } });
      return labTestDto(
        await tx.labTest.update({
          where: { id },
          data: { status: "SUBMITTED_FOR_REVIEW", submittedAt: now },
          include: labTestInclude,
        }),
      );
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

export async function completeLabTest(
  db: PrismaClient,
  staffId: string,
  id: string,
  requestId: string,
) {
  const actor = await labActor(db, staffId, "LAB_RESULT:REVIEW");
  return db.$transaction(
    async (tx) => {
      const record = await lockedLabTest(tx, id, labZoneWhere(actor));
      if (
        record.status !== "SUBMITTED_FOR_REVIEW" ||
        record.sample.status !== "ACCEPTED" ||
        !(await requiredComplete(tx, id))
      )
        throw new AppError("INVALID_LAB_TRANSITION");
      const now = new Date();
      await recordAction(tx, record, staffId, "LAB_TEST_COMPLETED", "COMPLETED", requestId);
      await tx.labResult.update({ where: { labTestId: id }, data: { completedAt: now } });
      return labTestDto(
        await tx.labTest.update({
          where: { id },
          data: { status: "COMPLETED", completedAt: now },
          include: labTestInclude,
        }),
      );
    },
    { maxWait: 30000, timeout: 30000 },
  );
}

export async function getLabResults(db: PrismaClient, staffId: string, id: string) {
  const detail = await getLabTest(db, staffId, id);
  return {
    labTestId: detail.id,
    status: detail.status,
    result: detail.result,
    parameters: detail.parameters,
  };
}
