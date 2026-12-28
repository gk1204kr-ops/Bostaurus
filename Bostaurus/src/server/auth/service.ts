import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";
import { authPolicy, verifyPassword } from "./password";
import { loadAccess } from "./access";
import bcrypt from "bcryptjs";

// Equal-cost password work also for unknown, disabled and locked identities.
const dummyHash = bcrypt.hashSync("unusable-dummy-credential-for-timing", authPolicy.bcryptCost);

export const normalizeEmail = (value: string) => value.trim().toLowerCase();
export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export async function login(db: PrismaClient, email: string, password: string, requestId: string) {
  const result = await db.$transaction(
    async (tx) => {
      // Serializes concurrent password failures and account/session changes for this identity.
      await tx.$lock(`staff-auth:${normalizeEmail(email)}`);
      const user = await tx.user.findUnique({ where: { email: normalizeEmail(email) } });
      const now = new Date();
      if (
        !user?.isStaff ||
        user.accountType !== "STAFF" ||
        !user.isActive ||
        !user.passwordHash ||
        (user.lockedUntil && user.lockedUntil > now)
      ) {
        await verifyPassword(password, dummyHash);
        return null;
      }
      if (!(await verifyPassword(password, user.passwordHash))) {
        const failures =
          (user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedAttempts) + 1;
        await tx.user.update({
          where: { id: user.id },
          data: {
            failedAttempts: failures,
            lockedUntil:
              failures >= authPolicy.failureLimit
                ? new Date(now.getTime() + authPolicy.lockoutMs)
                : null,
          },
        });
        return null;
      }
      const access = await loadAccess(tx, user.id);
      if (!access) return null;
      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(now.getTime() + authPolicy.sessionMs);
      await tx.user.update({
        where: { id: user.id },
        data: { failedAttempts: 0, lockedUntil: null },
      });
      await tx.authSession.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          action: "STAFF_LOGIN",
          resourceType: "User",
          resourceId: user.id,
          requestId,
        },
      });
      return { token, expiresAt, access };
    },
    { maxWait: 30000, timeout: 30000 },
  );
  if (!result) throw new AppError("INVALID_CREDENTIALS");
  return result;
}
export async function authenticateToken(db: PrismaClient, token?: string) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const session = await db.authSession.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  return loadAccess(db, session.userId);
}
export async function logout(db: PrismaClient, token: string | undefined, requestId: string) {
  if (!token) return;
  await db.$transaction(async (tx) => {
    const session = await tx.authSession.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!session) return;
    const changed = await tx.authSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (changed.count)
      await tx.auditLog.create({
        data: {
          actorUserId: session.userId,
          action: "STAFF_LOGOUT",
          resourceType: "User",
          resourceId: session.userId,
          requestId,
        },
      });
  });
}
