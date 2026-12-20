ALTER TABLE "StorefrontSession"
ADD COLUMN "demoVisitorId" TEXT;

CREATE INDEX "StorefrontSession_demoVisitorId_idx"
ON "StorefrontSession"("demoVisitorId");

ALTER TABLE "StorefrontSession"
ADD CONSTRAINT "StorefrontSession_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId")
REFERENCES "DemoVisitor"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;