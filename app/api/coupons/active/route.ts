import { NextResponse } from "next/server";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { prisma } from "@/utils/prisma";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

import {
  getCouponCartLines,
  validateCouponForCart,
  serializeCoupon,
  CouponCartItem,
} from "@/app/lib/coupons/coupon-service";

export async function POST(req: Request) {
  try {
    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = await getDemoVisitorId();

    if (demoMode && !demoVisitorId) {
      return NextResponse.json([], { status: 403 });
    }

    const tenant = await getDefaultTenant();

    if (!tenant) {
      return NextResponse.json([], { status: 200 });
    }

    const body = await req.json();
    const items = (body.items as CouponCartItem[]) ?? [];

    if (!items.length) {
      return NextResponse.json([]);
    }

    const lines = await getCouponCartLines(tenant.id, items);
    const now = new Date();

    const coupons = await prisma.coupon.findMany({
      where: {
        tenantId: tenant.id,
        active: true,
        AND: [
          ...(demoMode
            ? [
                {
                  OR: [{ demoVisitorId: null }, { demoVisitorId }],
                },
              ]
            : []),
          {
            OR: [{ startsAt: null }, { startsAt: { lte: now } }],
          },
          {
            OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
          },
        ],
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        code: true,
        description: true,
        type: true,
        value: true,
        minimumAmount: true,
        usageLimit: true,
        usedCount: true,
        startsAt: true,
        expiresAt: true,
        active: true,
      },
    });

    const availableCoupons = [];

    for (const coupon of coupons) {
      try {
        validateCouponForCart(coupon, lines, now);
        availableCoupons.push(serializeCoupon(coupon));
      } catch {
        // Coupon is not applicable to this cart.
      }
    }

    return NextResponse.json(availableCoupons);
  } catch (error) {
    console.error("[ACTIVE_COUPONS_ERROR]", error);

    return NextResponse.json([], {
      status: 500,
    });
  }
}
