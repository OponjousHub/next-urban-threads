CREATE TABLE IF NOT EXISTS "DemoVisitor" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DemoVisitor_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DemoVisitor_tokenHash_key"
ON "DemoVisitor"("tokenHash");

CREATE INDEX IF NOT EXISTS "DemoVisitor_expiresAt_idx"
ON "DemoVisitor"("expiresAt");