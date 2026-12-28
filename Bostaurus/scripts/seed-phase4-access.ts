import "dotenv/config";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "../src/server/db/types";

const db = createMongoDbClient();
try {
  await db.$transaction(
    async (tx) => {
      await tx.$lock("script-lock");
      const view = await tx.permission.upsert({
        where: { code: "SERVICEABILITY:VIEW" },
        create: { code: "SERVICEABILITY:VIEW" },
        update: {},
      });
      const manage = await tx.permission.upsert({
        where: { code: "SERVICEABILITY:MANAGE" },
        create: { code: "SERVICEABILITY:MANAGE" },
        update: {},
      });
      for (const code of ["SUPER_ADMIN", "ADMIN", "LAB_ASSISTANT"]) {
        const role = await tx.role.findUniqueOrThrow({ where: { code } });
        await tx.rolePermission.createMany({
          data: (code === "SUPER_ADMIN" ? [view, manage] : [view]).map((permission) => ({
            roleId: role.id,
            permissionId: permission.id,
          })),
          skipDuplicates: true,
        });
      }
    },
    { maxWait: 30000, timeout: 60000 },
  );
  console.info("Phase 4 access update: PASS");
} finally {
  await db.$disconnect();
}
