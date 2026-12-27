import { prisma } from "@/utils/prisma";
import { NextResponse } from "next/server";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Your demo session has expired. Please restart the demo." },
        { status: 401 },
      );
    }

    const param = await params;

    // All demo visitors can view tenant refunds, including baseline
    // refunds and refunds belonging to other demo visitors.
    const refund = await prisma.refundRequest.findFirst({
      where: {
        id: param.id,
        tenantId: tenant.id,
      },
      include: {
        order: {
          select: {
            id: true,
            totalAmount: true,
            shippingCost: true,
            currency: true,
          },
        },
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!refund) {
      return NextResponse.json(
        { message: "Refund not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(refund);
  } catch (error) {
    console.error("[GET_ADMIN_REFUND]", error);

    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json(
        { message: "You do not have permission to view refunds." },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { message: "Failed to retrieve refund." },
      { status: 500 },
    );
  }
}
