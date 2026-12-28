import "dotenv/config";
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createMongoDbClient } from "@/server/db/mongo-client";
import { PrismaClient } from "@/server/db/types";
import { hashPassword } from "@/server/auth/password";

const accounts = [
  ["DEV_SUPER_ADMIN", "superadmin@bostaurus.local", "SUPER_ADMIN", "Development Super Admin"],
  ["DEV_ADMIN", "admin@bostaurus.local", "ADMIN", "Development Admin"],
  [
    "DEV_LAB_ASSISTANT",
    "labassistant@bostaurus.local",
    "LAB_ASSISTANT",
    "Development Lab Assistant",
  ],
] as const;
const db = createMongoDbClient();
const credentials = accounts.map(([key, email, role, name]) => ({
  key,
  email,
  role,
  name,
  password: randomBytes(24).toString("base64url"),
}));

try {
  await db.$transaction(
    async (tx) => {
      for (const account of credentials) {
        const role = await tx.role.findUniqueOrThrow({ where: { code: account.role } });
        const user = await tx.user.upsert({
          where: { email: account.email },
          create: {
            email: account.email,
            name: account.name,
            isActive: true,
            isStaff: true,
            passwordHash: await hashPassword(account.password),
          },
          update: {
            name: account.name,
            isActive: true,
            isStaff: true,
            passwordHash: await hashPassword(account.password),
            failedAttempts: 0,
            lockedUntil: null,
          },
        });
        await tx.userRole.upsert({
          where: { userId_roleId: { userId: user.id, roleId: role.id } },
          create: { userId: user.id, roleId: role.id },
          update: {},
        });
      }
    },
    { maxWait: 30000, timeout: 60000 },
  );
  let env = await readFile(".env", "utf8");
  for (const account of credentials) {
    for (const [name, value] of [
      [account.key + "_EMAIL", account.email],
      [account.key + "_PASSWORD", account.password],
    ]) {
      const line = name + "=" + value;
      const expression = new RegExp("^" + name + "=.*$", "m");
      env = expression.test(env) ? env.replace(expression, line) : env + "\n" + line;
    }
  }
  await writeFile(".env", env.endsWith("\n") ? env : env + "\n", "utf8");
  console.info("Development staff accounts created and local credentials saved.");
} finally {
  await db.$disconnect();
}
