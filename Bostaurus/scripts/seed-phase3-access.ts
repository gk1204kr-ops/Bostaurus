import "dotenv/config";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";

const phase3Permissions = [
  "CATALOGUE:VIEW",
  "CATALOGUE:CREATE",
  "CATALOGUE:UPDATE",
  "CATALOGUE:PUBLISH",
  "PRICING:VIEW",
  "PRICING:MANAGE",
  "PACKAGE:VIEW",
  "PACKAGE:MANAGE",
] as const;
const staffReadPermissions = ["CATALOGUE:VIEW", "PRICING:VIEW", "PACKAGE:VIEW"] as const;

const db = createMongoDbClient();

try {
  await db.$transaction(
    async (tx) => {
      await tx.$lock("script-lock");
      await tx.permission.createMany({
        data: phase3Permissions.map((code) => ({ code })),
        skipDuplicates: true,
      });
      const permissions = await tx.permission.findMany({
        where: { code: { in: [...phase3Permissions] } },
        select: { id: true, code: true },
      });
      const ids = new Map(permissions.map((permission) => [permission.code, permission.id]));
      for (const roleCode of ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"] as const) {
        const role = await tx.role.findUniqueOrThrow({ where: { code: roleCode } });
        const granted = roleCode === "SUPER_ADMIN" ? phase3Permissions : staffReadPermissions;
        await tx.rolePermission.createMany({
          data: granted.map((code) => ({ roleId: role.id, permissionId: ids.get(code)! })),
          skipDuplicates: true,
        });
      }
    },
    { maxWait: 30000, timeout: 60000 },
  );
  console.info("Phase 3 access update: PASS");
} finally {
  await db.$disconnect();
}
