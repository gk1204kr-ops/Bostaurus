import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import * as catalogue from "@/server/modules/catalogue/service";

const marker = `P3${randomUUID().replaceAll("-", "").slice(0, 12)}`;
const ids = {
  categories: [] as string[],
  sampleTypes: [] as string[],
  tests: [] as string[],
  parameters: [] as string[],
  packages: [] as string[],
  versions: [] as string[],
};
let db: PrismaClient;
let actorId = "";
const permissionIds: string[] = [];
const createdRoleLinks: string[] = [];
beforeAll(async () => {
  db = createMongoDbClient();
  const bootstrap = await db.user.findUniqueOrThrow({
    where: { email: process.env.SEED_SUPER_ADMIN_EMAIL },
  });
  actorId = bootstrap.id;
  const role = await db.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
  for (const code of [
    "CATALOGUE:VIEW",
    "CATALOGUE:CREATE",
    "CATALOGUE:UPDATE",
    "CATALOGUE:PUBLISH",
    "PRICING:VIEW",
    "PRICING:MANAGE",
    "PACKAGE:VIEW",
    "PACKAGE:MANAGE",
  ]) {
    const existing = await db.permission.findUnique({ where: { code } });
    const permission = existing ?? (await db.permission.create({ data: { code } }));
    if (!existing) permissionIds.push(permission.id);
    const link = await db.rolePermission.findUnique({
      where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
    });
    if (!link) {
      await db.rolePermission.create({ data: { roleId: role.id, permissionId: permission.id } });
      createdRoleLinks.push(permission.id);
    }
  }
});
afterAll(async () => {
  const testIds = ids.tests,
    packageIds = ids.packages,
    categoryIds = ids.categories,
    sampleTypeIds = ids.sampleTypes,
    parameterIds = ids.parameters;
  await db.auditLog.deleteMany({
    where: {
      resourceId: {
        in: [
          ...testIds,
          ...packageIds,
          ...categoryIds,
          ...sampleTypeIds,
          ...parameterIds,
          ...ids.versions,
        ],
      },
    },
  });
  await db.testPackage.deleteMany({ where: { id: { in: packageIds } } });
  await db.testPrice.deleteMany({ where: { testId: { in: testIds } } });
  await db.testVersion.deleteMany({ where: { id: { in: ids.versions } } });
  await db.test.deleteMany({ where: { id: { in: testIds } } });
  await db.testCategory.deleteMany({ where: { id: { in: categoryIds } } });
  await db.sampleType.deleteMany({ where: { id: { in: sampleTypeIds } } });
  await db.parameterDefinition.deleteMany({ where: { id: { in: parameterIds } } });
  const role = await db.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
  await db.rolePermission.deleteMany({
    where: { roleId: role.id, permissionId: { in: createdRoleLinks } },
  });
  await db.permission.deleteMany({ where: { id: { in: permissionIds } } });
  await db.$disconnect();
});
describe("catalogue versioning and public selection", () => {
  it("keeps drafts private, locks published definitions, and selects current price", async () => {
    const category = await catalogue.saveCategory(
      db,
      actorId,
      undefined,
      { code: marker + "-cat", name: marker },
      marker,
    );
    ids.categories.push(category.id);
    const sampleType = await catalogue.saveSampleType(
      db,
      actorId,
      undefined,
      { code: marker + "-sample", name: marker },
      marker,
    );
    ids.sampleTypes.push(sampleType.id);
    const parameter = await catalogue.saveParameter(
      db,
      actorId,
      undefined,
      { code: marker + "-parameter", name: marker, resultType: "NUMERIC" },
      marker,
    );
    ids.parameters.push(parameter.id);
    const test = await catalogue.saveTest(
      db,
      actorId,
      undefined,
      { code: marker + "-test", name: marker, categoryId: category.id },
      marker,
    );
    ids.tests.push(test.id);
    const draft = await catalogue.createVersion(
      db,
      actorId,
      test.id,
      { sampleTypeId: sampleType.id, turnaroundHours: 24 },
      marker,
    );
    ids.versions.push(draft.id);
    await catalogue.assignParameter(
      db,
      actorId,
      draft.id,
      { parameterDefinitionId: parameter.id, displayOrder: 1, isRequired: true },
      marker,
    );
    await expect(
      catalogue.assignParameter(
        db,
        actorId,
        draft.id,
        { parameterDefinitionId: parameter.id, displayOrder: 2, isRequired: true },
        marker,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await catalogue.listTests(db, null, {}, true)).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ code: test.code })]),
    );
    await catalogue.publishVersion(db, actorId, draft.id, marker);
    await expect(
      catalogue.updateVersion(
        db,
        actorId,
        draft.id,
        { sampleTypeId: sampleType.id, turnaroundHours: 48 },
        marker,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    const second = await catalogue.createVersion(
      db,
      actorId,
      test.id,
      { sampleTypeId: sampleType.id, turnaroundHours: 48 },
      marker,
    );
    ids.versions.push(second.id);
    expect(second.versionNumber).toBe(2);
    await catalogue.publishVersion(db, actorId, second.id, marker);
    await catalogue.addTestPrice(
      db,
      actorId,
      test.id,
      { amount: "99.50", currency: "INR", effectiveFrom: new Date(Date.now() - 3600000) },
      marker,
    );
    const publicTest = await catalogue.getTest(db, null, test.code, true);
    expect(publicTest.versions).toHaveLength(1);
    expect(publicTest.versions[0].versionNumber).toBe(2);
    expect(publicTest.currentPrice?.amount).toBe("99.5");
    const audits = await db.auditLog.count({
      where: { resourceId: { in: [test.id, draft.id, second.id] } },
    });
    expect(audits).toBeGreaterThan(3);
  });
  it("enforces package membership uniqueness", async () => {
    const category = await catalogue.saveCategory(
      db,
      actorId,
      undefined,
      { code: marker + "-pcat", name: marker },
      marker,
    );
    ids.categories.push(category.id);
    const test = await catalogue.saveTest(
      db,
      actorId,
      undefined,
      { code: marker + "-ptest", name: marker, categoryId: category.id },
      marker,
    );
    ids.tests.push(test.id);
    const pack = await catalogue.savePackage(
      db,
      actorId,
      undefined,
      { code: marker + "-package", name: marker },
      marker,
    );
    ids.packages.push(pack.id);
    await catalogue.addPackageItem(
      db,
      actorId,
      pack.id,
      { testId: test.id, displayOrder: 1 },
      marker,
    );
    await expect(
      catalogue.addPackageItem(db, actorId, pack.id, { testId: test.id, displayOrder: 2 }, marker),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
