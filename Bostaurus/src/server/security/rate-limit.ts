import "server-only";
import { createHash } from "node:crypto";
import type { PrismaClient } from "@/server/db/types";
import { AppError } from "@/server/api/errors";

export function requestIdentity(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function enforceRateLimit(
  db: PrismaClient,
  namespace: string,
  identity: string,
  limit: number,
  windowSeconds: number,
) {
  const keyHash = createHash("sha256").update(`${namespace}:${identity}`).digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowSeconds * 1000);
  await db.$transaction(
    async (tx) => {
      await tx.$lock(`rate-limit:${keyHash}`);
      const current = await tx.rateLimitBucket.findUnique({ where: { keyHash } });
      if (!current || current.expiresAt <= now) {
        await tx.rateLimitBucket.upsert({
          where: { keyHash },
          create: { keyHash, namespace, windowStartedAt: now, expiresAt },
          update: { namespace, windowStartedAt: now, expiresAt, count: 1 },
        });
        return;
      }
      if (current.count >= limit) throw new AppError("RATE_LIMITED");
      await tx.rateLimitBucket.update({
        where: { keyHash },
        data: { count: { increment: 1 } },
      });
    },
    { maxWait: 30000, timeout: 30000 },
  );
}
