import "dotenv/config";
import { appendFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import { hashPassword } from "@/server/auth/password";

const email = "superadmin-" + randomBytes(6).toString("hex") + "@bostaurus.local";
const password = randomBytes(24).toString("base64url");
const db = createMongoDbClient();

try {
  await db.$transaction(
    async (tx) => {
      const role = await tx.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
      await tx.user.create({
        data: {
          email,
          name: "Generated Super Admin",
          passwordHash: await hashPassword(password),
          isActive: true,
          isStaff: true,
          roles: { create: { roleId: role.id } },
        },
      });
    },
    { maxWait: 30000, timeout: 60000 },
  );
  await appendFile(
    ".env",
    "\n# Generated local Super Admin login (replace or remove after first sign-in)\nBOSTAURUS_SUPER_ADMIN_EMAIL=" +
      email +
      "\nBOSTAURUS_SUPER_ADMIN_PASSWORD=" +
      password +
      "\n",
    "utf8",
  );
  console.info("Super Admin login created. Credentials were saved to Bostaurus/.env.");
} finally {
  await db.$disconnect();
}
