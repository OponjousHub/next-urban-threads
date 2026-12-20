BEGIN;
ALTER TABLE "User" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Product" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Order" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Address" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Review" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Category" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Coupon" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Newsletter" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "Contact" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "FAQ" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "CartItem" ADD COLUMN "demoVisitorId" TEXT;
ALTER TABLE "WishlistItem" ADD COLUMN "demoVisitorId" TEXT;

CREATE INDEX "User_demoVisitorId_idx" ON "User"("demoVisitorId");
CREATE INDEX "Product_demoVisitorId_idx" ON "Product"("demoVisitorId");
CREATE INDEX "Order_demoVisitorId_idx" ON "Order"("demoVisitorId");
CREATE INDEX "Address_demoVisitorId_idx" ON "Address"("demoVisitorId");
CREATE INDEX "Review_demoVisitorId_idx" ON "Review"("demoVisitorId");
CREATE INDEX "Category_demoVisitorId_idx" ON "Category"("demoVisitorId");
CREATE INDEX "Coupon_demoVisitorId_idx" ON "Coupon"("demoVisitorId");
CREATE INDEX "Newsletter_demoVisitorId_idx" ON "Newsletter"("demoVisitorId");
CREATE INDEX "Contact_demoVisitorId_idx" ON "Contact"("demoVisitorId");
CREATE INDEX "FAQ_demoVisitorId_idx" ON "FAQ"("demoVisitorId");
CREATE INDEX "CartItem_demoVisitorId_idx" ON "CartItem"("demoVisitorId");
CREATE INDEX "WishlistItem_demoVisitorId_idx" ON "WishlistItem"("demoVisitorId");

ALTER TABLE "User" ADD CONSTRAINT "User_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Product" ADD CONSTRAINT "Product_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Order" ADD CONSTRAINT "Order_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Address" ADD CONSTRAINT "Address_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Review" ADD CONSTRAINT "Review_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Category" ADD CONSTRAINT "Category_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Newsletter" ADD CONSTRAINT "Newsletter_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Contact" ADD CONSTRAINT "Contact_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FAQ" ADD CONSTRAINT "FAQ_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_demoVisitorId_fkey"
FOREIGN KEY ("demoVisitorId") REFERENCES "DemoVisitor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;
