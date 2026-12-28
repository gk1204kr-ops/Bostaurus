ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);

-- Existing email/password customers predate verification links; preserve their access.
UPDATE "User"
SET "emailVerifiedAt" = CURRENT_TIMESTAMP
WHERE "accountType" = 'CUSTOMER' AND "email" IS NOT NULL AND "passwordHash" IS NOT NULL;

ALTER TABLE "Test"
  ADD COLUMN "imageUrl" TEXT,
  ADD COLUMN "imagePublicId" TEXT;

CREATE TYPE "CustomerAccountTokenPurpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

CREATE TABLE "CustomerAccountToken" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "purpose" "CustomerAccountTokenPurpose" NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerAccountToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CustomerAccountToken_tokenHash_key" ON "CustomerAccountToken"("tokenHash");
CREATE INDEX "CustomerAccountToken_userId_purpose_usedAt_idx" ON "CustomerAccountToken"("userId", "purpose", "usedAt");
CREATE INDEX "CustomerAccountToken_expiresAt_idx" ON "CustomerAccountToken"("expiresAt");

ALTER TABLE "CustomerAccountToken"
  ADD CONSTRAINT "CustomerAccountToken_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
