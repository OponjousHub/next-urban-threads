import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

type RouteContext = {
  params: Promise<{
    couponId: string;
  }>;
};

export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const { couponId } = await params;
    const { tenant } = await requireAdminOrOwner();

    if (!tenant?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Your demo session has expired." },
        { status: 401 },
      );
    }

    const existingCoupon = await prisma.coupon.findFirst({
      where: {
        id: couponId,
        tenantId: tenant.id,
      },
    });

    if (!existingCoupon) {
      return NextResponse.json(
        { message: "Coupon not found." },
        { status: 404 },
      );
    }

    if (demoMode && existingCoupon.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          message:
            "You can only manage coupons created during your own demo session.",
        },
        { status: 403 },
      );
    }

    const body = await req.json();

    if (typeof body.active !== "boolean") {
      return NextResponse.json(
        { message: "A valid active status is required." },
        { status: 400 },
      );
    }

    const ownershipFilter = demoMode ? { demoVisitorId: demoVisitorId! } : {};

    const result = await prisma.coupon.updateMany({
      where: {
        id: couponId,
        tenantId: tenant.id,
        ...ownershipFilter,
      },
      data: {
        active: body.active,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { message: "Coupon could not be updated." },
        { status: 404 },
      );
    }

    const coupon = await prisma.coupon.findFirst({
      where: {
        id: couponId,
        tenantId: tenant.id,
      },
    });

    return NextResponse.json({
      success: true,
      coupon,
    });
  } catch (error) {
    console.error("[TOGGLE_COUPON_ERROR]", error);

    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Could not update coupon status.",
      },
      { status: 500 },
    );
  }
}
