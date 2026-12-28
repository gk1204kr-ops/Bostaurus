import "dotenv/config";
process.env.MONGODB_ENSURE_INDEXES = "true";
import { createMongoDbClient } from "../src/server/db/mongo-client";
import type { PrismaClient } from "../src/server/db/types";
import { permissions, staffRoles } from "../src/contracts/access";
import { hashPassword } from "../src/server/auth/password";

export async function seed(db: PrismaClient, email: string, password: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) throw new Error("Bootstrap email is required");
  return db.$transaction(
    async (tx) => {
      await tx.$lock("access-mutation:284102");
      await tx.permission.createMany({
        data: permissions.map((code) => ({ code })),
        skipDuplicates: true,
      });
      const permissionRows = await tx.permission.findMany({
        where: { code: { in: [...permissions] } },
      });
      for (const code of staffRoles) {
        const role = await tx.role.upsert({ where: { code }, create: { code }, update: {} });
        const permitted = permissionRows.filter(
          (p) =>
            code === "SUPER_ADMIN" ||
            (code === "ADMIN" &&
              [
                "BOOKING:VIEW",
                "PAYMENT:VIEW",
                "LOGISTICS:VIEW",
                "LOGISTICS:MANAGE",
                "SAMPLE:INTAKE",
                "LAB_TEST:VIEW",
                "REPORT:VIEW",
                "ANALYTICS:VIEW",
                "CMS:VIEW",
                "CMS:MANAGE",
              ].includes(p.code)) ||
            (code === "LAB_ASSISTANT" &&
              [
                "SAMPLE:INTAKE",
                "LAB_TEST:VIEW",
                "LAB_TEST:START",
                "LAB_RESULT:EDIT",
                "LAB_RESULT:SUBMIT",
                "REPORT:VIEW",
                "REPORT:GENERATE",
                "ANALYTICS:VIEW",
              ].includes(p.code)) ||
            [
              "DASHBOARD:VIEW",
              "CATALOGUE:VIEW",
              "PRICING:VIEW",
              "PACKAGE:VIEW",
              "SERVICEABILITY:VIEW",
            ].includes(p.code),
        );
        await tx.rolePermission.deleteMany({
          where: { roleId: role.id, permissionId: { notIn: permitted.map((p) => p.id) } },
        });
        await tx.rolePermission.createMany({
          data: permitted.map((permission) => ({
            roleId: role.id,
            permissionId: permission.id,
          })),
          skipDuplicates: true,
        });
      }
      const existing = await tx.user.findUnique({
        where: { email: normalized },
        include: { roles: { include: { role: true } } },
      });
      if (existing) {
        if (
          !existing.isStaff ||
          !existing.isActive ||
          !existing.roles.some((r) => r.role.code === "SUPER_ADMIN")
        )
          throw new Error(
            "Bootstrap identity exists but is not an active Super Admin; refusing implicit promotion",
          );
        return existing.id;
      }
      const superRole = await tx.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
      const user = await tx.user.create({
        data: {
          email: normalized,
          name: "Bootstrap Super Admin",
          isStaff: true,
          passwordHash: await hashPassword(password),
          roles: { create: { roleId: superRole.id } },
        },
      });
      await tx.auditLog.create({
        data: { action: "SUPER_ADMIN_BOOTSTRAPPED", resourceType: "User", resourceId: user.id },
      });
      return user.id;
    },
    { timeout: 120000, maxWait: 30000 },
  );
}
if (process.argv[1]?.endsWith("seed.ts")) {
  const db = createMongoDbClient();
  try {
    await seed(
      db,
      process.env.SEED_SUPER_ADMIN_EMAIL ?? "",
      process.env.SEED_SUPER_ADMIN_PASSWORD ?? "",
    );
    console.info("Foundational seed completed; credentials suppressed.");
  } catch (error) {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string" &&
      /^P[0-9]{4}$/.test(error.code)
        ? error.code
        : "UNCLASSIFIED";
    console.error(
      "Seed failed (" + code + "). Check local bootstrap configuration and database availability.",
    );
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}
