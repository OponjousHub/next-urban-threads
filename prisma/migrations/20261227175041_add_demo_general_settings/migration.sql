-- CreateTable
CREATE TABLE "DemoGeneralSettings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "demoVisitorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "country" TEXT NOT NULL,
    "currency" "currencyEnum" NOT NULL,
    "logo" TEXT,
    "primaryColor" TEXT,
    "timezone" TEXT NOT NULL,
    "businessAddress" TEXT,
    "heroTitle" TEXT,
    "heroSubtitle" TEXT,
    "heroCTA" TEXT,
    "heroImage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DemoGeneralSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DemoGeneralSettings_demoVisitorId_idx" ON "DemoGeneralSettings"("demoVisitorId");

-- CreateIndex
CREATE UNIQUE INDEX "DemoGeneralSettings_tenantId_demoVisitorId_key" ON "DemoGeneralSettings"("tenantId", "demoVisitorId");

-- AddForeignKey
ALTER TABLE "DemoGeneralSettings" ADD CONSTRAINT "DemoGeneralSettings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemoGeneralSettings" ADD CONSTRAINT "DemoGeneralSettings_demoVisitorId_fkey" FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
