import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ couponId: string }> },
) {
  try {
    const { couponId } = await params;
    const { tenant } = await requireAdminOrOwner();

    const body = await req.json();

    if (typeof body.active !== "boolean") {
      return NextResponse.json(
        { message: "A valid active status is required." },
        { status: 400 },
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

    const coupon = await prisma.coupon.update({
      where: {
        id: couponId,
      },
      data: {
        active: body.active,
      },
    });

    return NextResponse.json({
      success: true,
      coupon,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Coupon update failed.";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("COUPON TOGGLE ERROR:", error);

    return NextResponse.json(
      { message: "Could not update coupon status." },
      { status: 500 },
    );
  }
}
