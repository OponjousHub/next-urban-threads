-- AlterTable
ALTER TABLE "ShippingMethod" ADD COLUMN     "demoVisitorId" TEXT;

-- AlterTable
ALTER TABLE "ShippingRate" ADD COLUMN     "demoVisitorId" TEXT;

-- AlterTable
ALTER TABLE "ShippingZone" ADD COLUMN     "demoVisitorId" TEXT;

-- CreateIndex
CREATE INDEX "ShippingMethod_demoVisitorId_idx" ON "ShippingMethod"("demoVisitorId");

-- CreateIndex
CREATE INDEX "ShippingRate_demoVisitorId_idx" ON "ShippingRate"("demoVisitorId");

-- CreateIndex
CREATE INDEX "ShippingZone_demoVisitorId_idx" ON "ShippingZone"("demoVisitorId");

-- AddForeignKey
ALTER TABLE "ShippingZone" ADD CONSTRAINT "ShippingZone_demoVisitorId_fkey" FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShippingMethod" ADD CONSTRAINT "ShippingMethod_demoVisitorId_fkey" FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShippingRate" ADD CONSTRAINT "ShippingRate_demoVisitorId_fkey" FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
