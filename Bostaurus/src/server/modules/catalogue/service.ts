import "server-only";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { authorize } from "@/server/authorization/policy";
import { loadAccess } from "@/server/auth/access";
import type { PermissionCode } from "@/contracts/access";
import { parseInput } from "@/server/api/validation";
import {
  catalogueCategorySchema,
  catalogueListSchema,
  catalogueTestSchema,
  packageItemSchema,
  packageSchema,
  parameterSchema,
  priceSchema,
  priceUpdateSchema,
  sampleTypeSchema,
  testParameterSchema,
  testVersionSchema,
} from "./schemas";

const currentPrice = (now = new Date()) => ({
  where: {
    isActive: true,
    effectiveFrom: { lte: now },
    OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
  },
  orderBy: { effectiveFrom: "desc" as const },
  take: 1,
});
const active = { isActive: true };
function decimal(value: { toString(): string } | null | undefined) {
  return value?.toString() ?? null;
}
async function mutation<T>(
  db: PrismaClient,
  actorId: string,
  permission: PermissionCode,
  action: string,
  resourceType: string,
  resourceId: string | undefined,
  requestId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  try {
    return await db.$transaction(
      async (tx) => {
        await tx.$lock("catalogue-snapshot:284103");
        authorize(await loadAccess(tx, actorId), permission);
        const result = await work(tx);
        const id =
          typeof result === "object" &&
          result !== null &&
          "id" in result &&
          typeof result.id === "string"
            ? result.id
            : resourceId;
        await tx.auditLog.create({
          data: { actorUserId: actorId, action, resourceType, resourceId: id, requestId },
        });
        return result;
      },
      { timeout: 30000 },
    );
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
      throw new AppError("CONFLICT");
    throw error;
  }
}
function basicDto(value: {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  displayOrder?: number;
  defaultUnit?: string | null;
  resultType?: string;
}) {
  return { ...value };
}
export async function listCategories(
  db: PrismaClient,
  actorId: string | null,
  raw: unknown,
  publicOnly = false,
) {
  if (!publicOnly) authorize(await loadAccess(db, actorId!), "CATALOGUE:VIEW");
  const input = parseInput(catalogueListSchema, raw);
  const where = {
    ...(publicOnly ? active : input.active ? { isActive: input.active === "true" } : {}),
    ...(input.search
      ? {
          OR: [
            { name: { contains: input.search, mode: "insensitive" as const } },
            { code: { contains: input.search.toUpperCase(), mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  return (
    await db.testCategory.findMany({ where, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] })
  ).map(basicDto);
}
export async function saveCategory(
  db: PrismaClient,
  actorId: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(catalogueCategorySchema, raw);
  return mutation(
    db,
    actorId,
    id ? "CATALOGUE:UPDATE" : "CATALOGUE:CREATE",
    id ? "CATALOGUE_CATEGORY_UPDATED" : "CATALOGUE_CATEGORY_CREATED",
    "TestCategory",
    id,
    requestId,
    (tx) =>
      id
        ? tx.testCategory.update({ where: { id }, data: input })
        : tx.testCategory.create({ data: input }),
  );
}
export async function setCategoryActive(
  db: PrismaClient,
  actorId: string,
  id: string,
  isActive: boolean,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "CATALOGUE:UPDATE",
    isActive ? "CATALOGUE_CATEGORY_ACTIVATED" : "CATALOGUE_CATEGORY_DEACTIVATED",
    "TestCategory",
    id,
    requestId,
    (tx) => tx.testCategory.update({ where: { id }, data: { isActive } }),
  );
}
export async function listSampleTypes(
  db: PrismaClient,
  actorId: string | null,
  raw: unknown,
  publicOnly = false,
) {
  if (!publicOnly) authorize(await loadAccess(db, actorId!), "CATALOGUE:VIEW");
  const input = parseInput(catalogueListSchema, raw);
  return (
    await db.sampleType.findMany({
      where: publicOnly ? active : input.active ? { isActive: input.active === "true" } : {},
      orderBy: { name: "asc" },
    })
  ).map(basicDto);
}
export async function saveSampleType(
  db: PrismaClient,
  actorId: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(sampleTypeSchema, raw);
  return mutation(
    db,
    actorId,
    id ? "CATALOGUE:UPDATE" : "CATALOGUE:CREATE",
    id ? "SAMPLE_TYPE_UPDATED" : "SAMPLE_TYPE_CREATED",
    "SampleType",
    id,
    requestId,
    (tx) =>
      id
        ? tx.sampleType.update({ where: { id }, data: input })
        : tx.sampleType.create({ data: input }),
  );
}
export async function setSampleTypeActive(
  db: PrismaClient,
  actorId: string,
  id: string,
  isActive: boolean,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "CATALOGUE:UPDATE",
    isActive ? "SAMPLE_TYPE_ACTIVATED" : "SAMPLE_TYPE_DEACTIVATED",
    "SampleType",
    id,
    requestId,
    (tx) => tx.sampleType.update({ where: { id }, data: { isActive } }),
  );
}
export async function listParameters(db: PrismaClient, actorId: string, raw: unknown) {
  authorize(await loadAccess(db, actorId), "CATALOGUE:VIEW");
  const input = parseInput(catalogueListSchema, raw);
  return (
    await db.parameterDefinition.findMany({
      where: input.active ? { isActive: input.active === "true" } : {},
      orderBy: { name: "asc" },
    })
  ).map(basicDto);
}
export async function saveParameter(
  db: PrismaClient,
  actorId: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(parameterSchema, raw);
  return mutation(
    db,
    actorId,
    id ? "CATALOGUE:UPDATE" : "CATALOGUE:CREATE",
    id ? "CATALOGUE_PARAMETER_UPDATED" : "CATALOGUE_PARAMETER_CREATED",
    "ParameterDefinition",
    id,
    requestId,
    (tx) =>
      id
        ? tx.parameterDefinition.update({ where: { id }, data: input })
        : tx.parameterDefinition.create({ data: input }),
  );
}
export async function setParameterActive(
  db: PrismaClient,
  actorId: string,
  id: string,
  isActive: boolean,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "CATALOGUE:UPDATE",
    isActive ? "CATALOGUE_PARAMETER_ACTIVATED" : "CATALOGUE_PARAMETER_DEACTIVATED",
    "ParameterDefinition",
    id,
    requestId,
    (tx) => tx.parameterDefinition.update({ where: { id }, data: { isActive } }),
  );
}

const versionInclude = {
  sampleType: true,
  parameters: { include: { parameterDefinition: true }, orderBy: { displayOrder: "asc" as const } },
};
const testInclude = () => ({
  category: true,
  versions: { include: versionInclude, orderBy: { versionNumber: "desc" as const } },
  prices: currentPrice(),
});
function versionDto(v: Prisma.TestVersionGetPayload<{ include: typeof versionInclude }>) {
  return {
    id: v.id,
    versionNumber: v.versionNumber,
    status: v.status,
    description: v.description,
    sampleType: { id: v.sampleType.id, code: v.sampleType.code, name: v.sampleType.name },
    sampleQuantity: decimal(v.sampleQuantity),
    sampleQuantityUnit: v.sampleQuantityUnit,
    sampleInstructions: v.sampleInstructions,
    customerInstructions: v.customerInstructions,
    turnaroundHours: v.turnaroundHours,
    methodReference: v.methodReference,
    publishedAt: v.publishedAt,
    parameters: v.parameters.map((p) => ({
      id: p.parameterDefinitionId,
      parameterDefinitionId: p.parameterDefinitionId,
      code: p.parameterDefinition.code,
      name: p.parameterDefinition.name,
      resultType: p.parameterDefinition.resultType,
      unit: p.unit ?? p.parameterDefinition.defaultUnit,
      isRequired: p.isRequired,
      decimalPrecision: p.decimalPrecision,
      referenceMin: decimal(p.referenceMin),
      referenceMax: decimal(p.referenceMax),
      referenceText: p.referenceText,
      displayOrder: p.displayOrder,
    })),
  };
}
function testDto(t: Prisma.TestGetPayload<{ include: ReturnType<typeof testInclude> }>) {
  return {
    id: t.id,
    code: t.code,
    name: t.name,
    imageUrl: t.imageUrl,
    imagePublicId: t.imagePublicId,
    isActive: t.isActive,
    category: { id: t.category.id, code: t.category.code, name: t.category.name },
    currentPrice: t.prices[0]
      ? {
          amount: decimal(t.prices[0].amount),
          currency: t.prices[0].currency,
          effectiveFrom: t.prices[0].effectiveFrom,
        }
      : null,
    versions: t.versions.map(versionDto),
  };
}
export async function listTests(
  db: PrismaClient,
  actorId: string | null,
  raw: unknown,
  publicOnly = false,
) {
  if (!publicOnly) authorize(await loadAccess(db, actorId!), "CATALOGUE:VIEW");
  const input = parseInput(catalogueListSchema, raw);
  const where = {
    ...(publicOnly
      ? {
          isActive: true,
          category: { isActive: true },
          versions: { some: { status: "PUBLISHED" as const, sampleType: { isActive: true } } },
        }
      : input.active
        ? { isActive: input.active === "true" }
        : {}),
    ...(input.category ? { category: { code: input.category.toUpperCase() } } : {}),
    ...(input.sampleType
      ? {
          versions: {
            some: {
              status: "PUBLISHED" as const,
              sampleType: { code: input.sampleType.toUpperCase(), isActive: true },
            },
          },
        }
      : {}),
    ...(input.search
      ? {
          OR: [
            { name: { contains: input.search, mode: "insensitive" as const } },
            { code: { contains: input.search.toUpperCase(), mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const items = await db.test.findMany({ where, include: testInclude(), orderBy: { name: "asc" } });
  return items.map((t) => {
    const dto = testDto(t);
    return publicOnly
      ? { ...dto, versions: dto.versions.filter((v) => v.status === "PUBLISHED") }
      : dto;
  });
}
export async function getTest(
  db: PrismaClient,
  actorId: string | null,
  idOrCode: string,
  publicOnly = false,
) {
  const row = await db.test.findFirst({
    where: {
      ...(publicOnly ? { isActive: true, category: { isActive: true } } : {}),
      OR: [{ id: idOrCode }, { code: idOrCode.toUpperCase() }],
    },
    include: testInclude(),
  });
  if (!row) throw new AppError("NOT_FOUND");
  if (!publicOnly) authorize(await loadAccess(db, actorId!), "CATALOGUE:VIEW");
  const dto = testDto(row);
  if (publicOnly) {
    const versions = dto.versions.filter((v) => v.status === "PUBLISHED");
    if (!versions.length) throw new AppError("NOT_FOUND");
    return { ...dto, versions };
  }
  return dto;
}
export async function saveTest(
  db: PrismaClient,
  actorId: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(catalogueTestSchema, raw);
  return mutation(
    db,
    actorId,
    id ? "CATALOGUE:UPDATE" : "CATALOGUE:CREATE",
    id ? "CATALOGUE_TEST_UPDATED" : "CATALOGUE_TEST_CREATED",
    "Test",
    id,
    requestId,
    async (tx) => {
      if (!(await tx.testCategory.findUnique({ where: { id: input.categoryId } }))?.isActive)
        throw new AppError("VALIDATION_ERROR", { categoryId: ["Select an active category."] });
      return id ? tx.test.update({ where: { id }, data: input }) : tx.test.create({ data: input });
    },
  );
}
export async function setTestActive(
  db: PrismaClient,
  actorId: string,
  id: string,
  isActive: boolean,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "CATALOGUE:UPDATE",
    isActive ? "CATALOGUE_TEST_ACTIVATED" : "CATALOGUE_TEST_DEACTIVATED",
    "Test",
    id,
    requestId,
    (tx) => tx.test.update({ where: { id }, data: { isActive } }),
  );
}
export async function createVersion(
  db: PrismaClient,
  actorId: string,
  testId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(testVersionSchema, raw);
  return mutation(
    db,
    actorId,
    "CATALOGUE:CREATE",
    "TEST_VERSION_CREATED",
    "TestVersion",
    undefined,
    requestId,
    async (tx) => {
      if (!(await tx.test.findUnique({ where: { id: testId } }))) throw new AppError("NOT_FOUND");
      if (!(await tx.sampleType.findUnique({ where: { id: input.sampleTypeId } }))?.isActive)
        throw new AppError("VALIDATION_ERROR", { sampleTypeId: ["Select an active sample type."] });
      const last = await tx.testVersion.aggregate({
        where: { testId },
        _max: { versionNumber: true },
      });
      return tx.testVersion.create({
        data: { testId, versionNumber: (last._max.versionNumber ?? 0) + 1, ...input },
      });
    },
  );
}
export async function updateVersion(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(testVersionSchema, raw);
  return mutation(
    db,
    actorId,
    "CATALOGUE:UPDATE",
    "TEST_VERSION_UPDATED",
    "TestVersion",
    id,
    requestId,
    async (tx) => {
      const version = await tx.testVersion.findUnique({ where: { id } });
      if (!version) throw new AppError("NOT_FOUND");
      if (version.status !== "DRAFT") throw new AppError("CONFLICT");
      return tx.testVersion.update({ where: { id }, data: input });
    },
  );
}
export async function publishVersion(
  db: PrismaClient,
  actorId: string,
  id: string,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "CATALOGUE:PUBLISH",
    "TEST_VERSION_PUBLISHED",
    "TestVersion",
    id,
    requestId,
    async (tx) => {
      const version = await tx.testVersion.findUnique({ where: { id } });
      if (!version) throw new AppError("NOT_FOUND");
      if (version.status !== "DRAFT") throw new AppError("CONFLICT");
      await tx.testVersion.updateMany({
        where: { testId: version.testId, status: "PUBLISHED" },
        data: { status: "RETIRED" },
      });
      return tx.testVersion.update({
        where: { id },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
    },
  );
}
export async function retireVersion(
  db: PrismaClient,
  actorId: string,
  id: string,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "CATALOGUE:PUBLISH",
    "TEST_VERSION_RETIRED",
    "TestVersion",
    id,
    requestId,
    async (tx) => {
      const version = await tx.testVersion.findUnique({ where: { id } });
      if (!version) throw new AppError("NOT_FOUND");
      return tx.testVersion.update({ where: { id }, data: { status: "RETIRED" } });
    },
  );
}
export async function assignParameter(
  db: PrismaClient,
  actorId: string,
  versionId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(testParameterSchema, raw);
  return mutation(
    db,
    actorId,
    "CATALOGUE:UPDATE",
    "TEST_PARAMETER_ASSIGNED",
    "TestVersion",
    versionId,
    requestId,
    async (tx) => {
      const version = await tx.testVersion.findUnique({ where: { id: versionId } });
      if (!version) throw new AppError("NOT_FOUND");
      if (version.status !== "DRAFT") throw new AppError("CONFLICT");
      if (
        !(await tx.parameterDefinition.findUnique({ where: { id: input.parameterDefinitionId } }))
          ?.isActive
      )
        throw new AppError("VALIDATION_ERROR");
      return tx.testParameter.create({ data: { testVersionId: versionId, ...input } });
    },
  );
}
export async function removeAssignedParameter(
  db: PrismaClient,
  actorId: string,
  versionId: string,
  parameterId: string,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "CATALOGUE:UPDATE",
    "TEST_PARAMETER_REMOVED",
    "TestVersion",
    versionId,
    requestId,
    async (tx) => {
      const version = await tx.testVersion.findUnique({ where: { id: versionId } });
      if (!version) throw new AppError("NOT_FOUND");
      if (version.status !== "DRAFT") throw new AppError("CONFLICT");
      const existing = await tx.testParameter.findFirst({
        where: { id: parameterId, testVersionId: versionId },
      });
      if (!existing) throw new AppError("NOT_FOUND");
      return tx.testParameter.delete({ where: { id: parameterId } });
    },
  );
}
export async function addTestPrice(
  db: PrismaClient,
  actorId: string,
  testId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(priceSchema, raw);
  return mutation(
    db,
    actorId,
    "PRICING:MANAGE",
    "TEST_PRICE_CREATED",
    "TestPrice",
    undefined,
    requestId,
    async (tx) => {
      if (!(await tx.test.findUnique({ where: { id: testId } }))) throw new AppError("NOT_FOUND");
      return tx.testPrice.create({ data: { testId, ...input } });
    },
  );
}

export async function listPricing(db: PrismaClient, actorId: string) {
  authorize(await loadAccess(db, actorId), "PRICING:VIEW");
  const [tests, packages] = await Promise.all([
    db.test.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
        prices: { orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }] },
      },
      orderBy: { name: "asc" },
    }),
    db.testPackage.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
        prices: { orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }] },
      },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
  ]);
  const prices = (
    items: {
      id: string;
      amount: { toString(): string };
      currency: string;
      effectiveFrom: Date;
      effectiveTo: Date | null;
      isActive: boolean;
    }[],
  ) => items.map((price) => ({ ...price, amount: price.amount.toString() }));
  return {
    tests: tests.map((test) => ({ ...test, prices: prices(test.prices) })),
    packages: packages.map((item) => ({ ...item, prices: prices(item.prices) })),
  };
}

export async function updateTestPrice(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(priceUpdateSchema, raw);
  return mutation(
    db,
    actorId,
    "PRICING:MANAGE",
    "TEST_PRICE_UPDATED",
    "TestPrice",
    id,
    requestId,
    async (tx) => {
      if (!(await tx.testPrice.findUnique({ where: { id } }))) throw new AppError("NOT_FOUND");
      return tx.testPrice.update({ where: { id }, data: input });
    },
  );
}

export async function updatePackagePrice(
  db: PrismaClient,
  actorId: string,
  id: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(priceUpdateSchema, raw);
  return mutation(
    db,
    actorId,
    "PRICING:MANAGE",
    "TEST_PACKAGE_PRICE_UPDATED",
    "TestPackagePrice",
    id,
    requestId,
    async (tx) => {
      if (!(await tx.testPackagePrice.findUnique({ where: { id } })))
        throw new AppError("NOT_FOUND");
      return tx.testPackagePrice.update({ where: { id }, data: input });
    },
  );
}

const packageInclude = () => ({
  items: {
    include: { test: { include: { category: true, prices: currentPrice() } } },
    orderBy: { displayOrder: "asc" as const },
  },
  prices: currentPrice(),
});
function packageDto(
  p: Prisma.TestPackageGetPayload<{ include: ReturnType<typeof packageInclude> }>,
) {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    description: p.description,
    isActive: p.isActive,
    displayOrder: p.displayOrder,
    currentPrice: p.prices[0]
      ? {
          amount: decimal(p.prices[0].amount),
          currency: p.prices[0].currency,
          effectiveFrom: p.prices[0].effectiveFrom,
        }
      : null,
    tests: p.items.map((i) => ({
      id: i.test.id,
      code: i.test.code,
      name: i.test.name,
      category: { code: i.test.category.code, name: i.test.category.name },
      currentPrice: i.test.prices[0]
        ? { amount: decimal(i.test.prices[0].amount), currency: i.test.prices[0].currency }
        : null,
    })),
  };
}
export async function listPackages(
  db: PrismaClient,
  actorId: string | null,
  raw: unknown,
  publicOnly = false,
) {
  if (!publicOnly) authorize(await loadAccess(db, actorId!), "PACKAGE:VIEW");
  const input = parseInput(catalogueListSchema, raw);
  const rows = await db.testPackage.findMany({
    where: publicOnly ? active : input.active ? { isActive: input.active === "true" } : {},
    include: packageInclude(),
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
  });
  return rows.map(packageDto);
}
export async function getPackage(
  db: PrismaClient,
  actorId: string | null,
  idOrCode: string,
  publicOnly = false,
) {
  const row = await db.testPackage.findFirst({
    where: {
      ...(publicOnly ? active : {}),
      OR: [{ id: idOrCode }, { code: idOrCode.toUpperCase() }],
    },
    include: packageInclude(),
  });
  if (!row) throw new AppError("NOT_FOUND");
  if (!publicOnly) authorize(await loadAccess(db, actorId!), "PACKAGE:VIEW");
  return packageDto(row);
}
export async function savePackage(
  db: PrismaClient,
  actorId: string,
  id: string | undefined,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(packageSchema, raw);
  return mutation(
    db,
    actorId,
    id ? "PACKAGE:MANAGE" : "PACKAGE:MANAGE",
    id ? "TEST_PACKAGE_UPDATED" : "TEST_PACKAGE_CREATED",
    "TestPackage",
    id,
    requestId,
    (tx) =>
      id
        ? tx.testPackage.update({ where: { id }, data: input })
        : tx.testPackage.create({ data: input }),
  );
}
export async function setPackageActive(
  db: PrismaClient,
  actorId: string,
  id: string,
  isActive: boolean,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "PACKAGE:MANAGE",
    isActive ? "TEST_PACKAGE_ACTIVATED" : "TEST_PACKAGE_DEACTIVATED",
    "TestPackage",
    id,
    requestId,
    (tx) => tx.testPackage.update({ where: { id }, data: { isActive } }),
  );
}
export async function addPackageItem(
  db: PrismaClient,
  actorId: string,
  packageId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(packageItemSchema, raw);
  return mutation(
    db,
    actorId,
    "PACKAGE:MANAGE",
    "TEST_PACKAGE_ITEM_ADDED",
    "TestPackage",
    packageId,
    requestId,
    async (tx) => {
      if (!(await tx.testPackage.findUnique({ where: { id: packageId } })))
        throw new AppError("NOT_FOUND");
      if (!(await tx.test.findUnique({ where: { id: input.testId } })))
        throw new AppError("NOT_FOUND");
      return tx.testPackageItem.create({ data: { packageId, ...input } });
    },
  );
}
export async function removePackageItem(
  db: PrismaClient,
  actorId: string,
  packageId: string,
  testId: string,
  requestId: string,
) {
  return mutation(
    db,
    actorId,
    "PACKAGE:MANAGE",
    "TEST_PACKAGE_ITEM_REMOVED",
    "TestPackage",
    packageId,
    requestId,
    async (tx) => {
      const item = await tx.testPackageItem.findFirst({
        where: { packageId, testId },
      });
      if (!item) throw new AppError("NOT_FOUND");
      return tx.testPackageItem.delete({
        where: { packageId_testId: { packageId, testId } },
      });
    },
  );
}
export async function addPackagePrice(
  db: PrismaClient,
  actorId: string,
  packageId: string,
  raw: unknown,
  requestId: string,
) {
  const input = parseInput(priceSchema, raw);
  return mutation(
    db,
    actorId,
    "PRICING:MANAGE",
    "TEST_PACKAGE_PRICE_CREATED",
    "TestPackagePrice",
    undefined,
    requestId,
    async (tx) => {
      if (!(await tx.testPackage.findUnique({ where: { id: packageId } })))
        throw new AppError("NOT_FOUND");
      return tx.testPackagePrice.create({ data: { packageId, ...input } });
    },
  );
}
