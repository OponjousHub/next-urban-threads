"use server";

import { prisma } from "@/utils/prisma";
import { getAuthPayload } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { Prisma } from "@prisma/client";

type CreateCouponData = {
  code: string;
  description?: string;
  type: "PERCENTAGE" | "FIXED";
  value: string | number;
  minimumOrderAmount?: string | number | null;
  usageLimit?: string | number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  active?: boolean;
};

export async function createCoupon(data: CreateCouponData) {
  const { tenant } = await getAuthPayload();

  if (!tenant?.id) {
    throw new Error("Tenant not found");
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    throw new Error(
      "Your demo session is missing or has expired. Please restart the demo.",
    );
  }

  const code = data.code.trim().toUpperCase();

  if (!code) {
    throw new Error("Coupon code is required.");
  }

  const value = Number(data.value);

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Discount value must be greater than zero.");
  }

  if (data.type === "PERCENTAGE" && value > 100) {
    throw new Error("Percentage discount cannot exceed 100%.");
  }

  const minimumAmount =
    data.minimumOrderAmount !== undefined &&
    data.minimumOrderAmount !== null &&
    data.minimumOrderAmount !== ""
      ? Number(data.minimumOrderAmount)
      : null;

  if (
    minimumAmount !== null &&
    (!Number.isFinite(minimumAmount) || minimumAmount < 0)
  ) {
    throw new Error(
      "Minimum order amount must be a valid non-negative number.",
    );
  }

  const usageLimit =
    data.usageLimit !== undefined &&
    data.usageLimit !== null &&
    data.usageLimit !== ""
      ? Number(data.usageLimit)
      : null;

  if (
    usageLimit !== null &&
    (!Number.isInteger(usageLimit) || usageLimit <= 0)
  ) {
    throw new Error("Usage limit must be a positive whole number.");
  }

  const existingCoupon = await prisma.coupon.findUnique({
    where: { code },
    select: { id: true },
  });

  if (existingCoupon) {
    throw new Error(
      `Coupon code "${code}" already exists. Please choose another code.`,
    );
  }

  try {
    const coupon = await prisma.coupon.create({
      data: {
        code,
        description: data.description?.trim() || null,
        type: data.type,
        value,
        minimumAmount,
        usageLimit,
        startsAt: data.startsAt ? new Date(data.startsAt) : null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        active: data.active ?? true,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    return {
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      type: coupon.type,
      value: Number(coupon.value),
      minimumAmount:
        coupon.minimumAmount !== null ? Number(coupon.minimumAmount) : null,
      usageLimit: coupon.usageLimit,
      usedCount: coupon.usedCount,
      startsAt: coupon.startsAt?.toISOString() ?? null,
      expiresAt: coupon.expiresAt?.toISOString() ?? null,
      active: coupon.active,
      tenantId: coupon.tenantId,
      createdAt: coupon.createdAt.toISOString(),
      updatedAt: coupon.updatedAt.toISOString(),
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error(
        `Coupon code "${code}" already exists. Please choose another code.`,
      );
    }

    throw error;
  }
}
