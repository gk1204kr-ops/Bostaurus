import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";

export const mobileTokenHash = (value: string) => createHash("sha256").update(value).digest("hex");
export const mobileSessionMs = 72 * 60 * 60 * 1000;
export type CustomerAccess = {
  id: string;
  loginId: string | null;
  phone: string | null;
  fullName: string;
  email: string | null;
};

export async function requireCustomer(db: PrismaClient, request: Request): Promise<CustomerAccess> {
  const header = request.headers.get("authorization");
  const token = header?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!token) throw new AppError("AUTHENTICATION_REQUIRED");
  const session = await db.customerSession.findUnique({
    where: { accessTokenHash: mobileTokenHash(token) },
    include: { user: { include: { customerProfile: true } } },
  });
  if (
    !session ||
    session.revokedAt ||
    session.accessExpiresAt <= new Date() ||
    session.user.accountType !== "CUSTOMER" ||
    !session.user.isActive ||
    !session.user.customerProfile
  )
    throw new AppError("AUTHENTICATION_REQUIRED");
  return {
    id: session.userId,
    loginId: session.user.loginId,
    phone: session.user.phone,
    fullName: session.user.customerProfile.fullName,
    email: session.user.customerProfile.email,
  };
}

export async function createCustomerSession(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  fixedExpiresAt = new Date(Date.now() + mobileSessionMs),
) {
  const accessToken = randomBytes(32).toString("base64url"),
    refreshToken = randomBytes(32).toString("base64url");
  const accessExpiresAt = fixedExpiresAt,
    refreshExpiresAt = fixedExpiresAt;
  await db.customerSession.create({
    data: {
      userId,
      accessTokenHash: mobileTokenHash(accessToken),
      refreshTokenHash: mobileTokenHash(refreshToken),
      accessExpiresAt,
      refreshExpiresAt,
    },
  });
  return { accessToken, refreshToken, accessExpiresAt, refreshExpiresAt };
}

export async function rotateCustomerSession(db: PrismaClient, refreshToken: string) {
  return rotateMobileSession(db, refreshToken, "CUSTOMER");
}

export async function rotateMobileSession(
  db: PrismaClient,
  refreshToken: string,
  expectedAccountType?: "CUSTOMER" | "STAFF",
) {
  return db.$transaction(
    async (tx) => {
      const current = await tx.customerSession.findUnique({
        where: { refreshTokenHash: mobileTokenHash(refreshToken) },
        include: { user: true },
      });
      if (
        !current ||
        current.revokedAt ||
        current.refreshExpiresAt <= new Date() ||
        (expectedAccountType && current.user.accountType !== expectedAccountType) ||
        !current.user.isActive
      )
        throw new AppError("AUTHENTICATION_REQUIRED");
      const changed = await tx.customerSession.updateMany({
        where: { id: current.id, revokedAt: null },
        data: { revokedAt: new Date(), rotatedAt: new Date() },
      });
      if (!changed.count) throw new AppError("AUTHENTICATION_REQUIRED");
      return createCustomerSession(tx, current.userId, current.refreshExpiresAt);
    },
    { maxWait: 30000, timeout: 30000 },
  );
}
export async function revokeCustomerSession(db: PrismaClient, request: Request) {
  const customer = await requireCustomer(db, request);
  await revokeMobileSession(db, request, customer.id);
}

export async function revokeMobileSession(
  db: PrismaClient,
  request: Request,
  expectedUserId?: string,
) {
  const token = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!token) throw new AppError("AUTHENTICATION_REQUIRED");
  const session = await db.customerSession.findUnique({
    where: { accessTokenHash: mobileTokenHash(token) },
  });
  if (!session || (expectedUserId && session.userId !== expectedUserId))
    throw new AppError("AUTHENTICATION_REQUIRED");
  await db.customerSession.updateMany({
    where: { id: session.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
