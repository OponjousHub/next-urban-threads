import { prisma } from "@/utils/prisma";
import { NextResponse } from "next/server";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { tenant } = await requireAdminOrOwner();

    const refund = await prisma.refundRequest.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        storeMode: tenant.storeMode,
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
    const message = error instanceof Error ? error.message : "Unauthorized";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("GET REFUND DETAILS ERROR:", error);

    return NextResponse.json(
      { error: "Failed to fetch refund details." },
      { status: 500 },
    );
  }
}
