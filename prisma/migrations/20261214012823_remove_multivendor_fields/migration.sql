/*
  Warnings:

  - The values [NEW_VENDOR_APPLICATION,VENDOR_APPROVED,VENDOR_REJECTED] on the enum `AdminNotificationType` will be removed. If these variants are still used in the database, this will fail.
  - The values [Vendor] on the enum `Role` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `storeMode` on the `AdminNotification` table. All the data in the column will be lost.
  - You are about to drop the column `storeMode` on the `Contact` table. All the data in the column will be lost.
  - You are about to drop the column `vendorId` on the `Coupon` table. All the data in the column will be lost.
  - You are about to drop the column `commissionAmount` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `vendorId` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `storeMode` on the `OrderItem` table. All the data in the column will be lost.
  - You are about to drop the column `vendorId` on the `OrderItem` table. All the data in the column will be lost.
  - You are about to drop the column `vendorNotified` on the `PaymentFinalization` table. All the data in the column will be lost.
  - You are about to drop the column `storeMode` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the column `vendorId` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the column `storeMode` on the `RefundRequest` table. All the data in the column will be lost.
  - You are about to drop the column `vendorId` on the `RefundRequest` table. All the data in the column will be lost.
  - You are about to drop the column `storeMode` on the `Review` table. All the data in the column will be lost.
  - You are about to drop the column `storeMode` on the `StorefrontSession` table. All the data in the column will be lost.
  - You are about to drop the column `storeMode` on the `Tenant` table. All the data in the column will be lost.
  - You are about to drop the column `vendorId` on the `User` table. All the data in the column will be lost.
  - You are about to drop the `StoreFollow` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Vendor` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VendorApplication` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VendorBankAccount` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VendorNotification` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VendorNotificationSettings` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VendorPayout` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[tenantId,sessionKey]` on the table `StorefrontSession` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "AdminNotificationType_new" AS ENUM ('NEW_ORDER', 'NEW_REVIEW', 'ORDER_CANCELLED', 'ORDER_DELIVERED', 'REFUND_REQUEST', 'REFUND_APPROVED', 'REFUND_REJECTED', 'REFUND_CANCELLED', 'NEW_SUPPORT_TICKET', 'LOW_STOCK', 'OUT_OF_STOCK', 'NEW_CUSTOMER', 'SYSTEM', 'PAYMENT_RECEIVED', 'REFUNDED');
ALTER TABLE "AdminNotification" ALTER COLUMN "type" TYPE "AdminNotificationType_new" USING ("type"::text::"AdminNotificationType_new");
ALTER TYPE "AdminNotificationType" RENAME TO "AdminNotificationType_old";
ALTER TYPE "AdminNotificationType_new" RENAME TO "AdminNotificationType";
DROP TYPE "public"."AdminNotificationType_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "Role_new" AS ENUM ('USER', 'ADMIN', 'OWNER');
ALTER TABLE "public"."User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "public"."Role_old";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'USER';
COMMIT;

-- DropForeignKey
ALTER TABLE "Coupon" DROP CONSTRAINT "Coupon_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "Product" DROP CONSTRAINT "Product_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "StoreFollow" DROP CONSTRAINT "StoreFollow_userId_fkey";

-- DropForeignKey
ALTER TABLE "StoreFollow" DROP CONSTRAINT "StoreFollow_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "Vendor" DROP CONSTRAINT "Vendor_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "VendorApplication" DROP CONSTRAINT "VendorApplication_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "VendorApplication" DROP CONSTRAINT "VendorApplication_userId_fkey";

-- DropForeignKey
ALTER TABLE "VendorBankAccount" DROP CONSTRAINT "VendorBankAccount_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "VendorBankAccount" DROP CONSTRAINT "VendorBankAccount_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "VendorNotification" DROP CONSTRAINT "VendorNotification_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "VendorNotificationSettings" DROP CONSTRAINT "VendorNotificationSettings_vendorId_fkey";

-- DropForeignKey
ALTER TABLE "VendorPayout" DROP CONSTRAINT "VendorPayout_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "VendorPayout" DROP CONSTRAINT "VendorPayout_vendorId_fkey";

-- DropIndex
DROP INDEX "Coupon_vendorId_idx";

-- DropIndex
DROP INDEX "StorefrontSession_tenantId_storeMode_lastSeenAt_idx";

-- DropIndex
DROP INDEX "StorefrontSession_tenantId_storeMode_sessionKey_key";

-- DropIndex
DROP INDEX "StorefrontSession_tenantId_storeMode_startedAt_idx";

-- AlterTable
ALTER TABLE "AdminNotification" DROP COLUMN "storeMode";

-- AlterTable
ALTER TABLE "Contact" DROP COLUMN "storeMode";

-- AlterTable
ALTER TABLE "Coupon" DROP COLUMN "vendorId";

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "commissionAmount",
DROP COLUMN "vendorId";

-- AlterTable
ALTER TABLE "OrderItem" DROP COLUMN "storeMode",
DROP COLUMN "vendorId";

-- AlterTable
ALTER TABLE "PaymentFinalization" DROP COLUMN "vendorNotified";

-- AlterTable
ALTER TABLE "Product" DROP COLUMN "storeMode",
DROP COLUMN "vendorId";

-- AlterTable
ALTER TABLE "RefundRequest" DROP COLUMN "storeMode",
DROP COLUMN "vendorId";

-- AlterTable
ALTER TABLE "Review" DROP COLUMN "storeMode";

-- AlterTable
ALTER TABLE "StorefrontSession" DROP COLUMN "storeMode";

-- AlterTable
ALTER TABLE "Tenant" DROP COLUMN "storeMode";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "vendorId";

-- DropTable
DROP TABLE "StoreFollow";

-- DropTable
DROP TABLE "Vendor";

-- DropTable
DROP TABLE "VendorApplication";

-- DropTable
DROP TABLE "VendorBankAccount";

-- DropTable
DROP TABLE "VendorNotification";

-- DropTable
DROP TABLE "VendorNotificationSettings";

-- DropTable
DROP TABLE "VendorPayout";

-- DropEnum
DROP TYPE "PayoutStatus";

-- DropEnum
DROP TYPE "VendorApplicationStatus";

-- DropEnum
DROP TYPE "VendorNotificationType";

-- DropEnum
DROP TYPE "VendorStatus";

-- CreateIndex
CREATE INDEX "StorefrontSession_tenantId_startedAt_idx" ON "StorefrontSession"("tenantId", "startedAt");

-- CreateIndex
CREATE INDEX "StorefrontSession_tenantId_lastSeenAt_idx" ON "StorefrontSession"("tenantId", "lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "StorefrontSession_tenantId_sessionKey_key" ON "StorefrontSession"("tenantId", "sessionKey");
