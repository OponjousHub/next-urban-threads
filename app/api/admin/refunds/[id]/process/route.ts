import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { processRefund } from "@/app/lib/refunds/refund.service";

type RefundOption = "ITEMS_ONLY" | "ITEMS_PLUS_SHIPPING";

const OWNERSHIP_ERROR =
  "You can only manage refunds for orders created during your own demo session.";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        {
          success: false,
          message: "Your demo session has expired. Please restart the demo.",
        },
        { status: 401 },
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Refund ID is required." },
        { status: 400 },
      );
    }

    const refund = await prisma.refundRequest.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        order: {
          select: {
            demoVisitorId: true,
          },
        },
      },
    });

    if (!refund) {
      return NextResponse.json(
        { success: false, message: "Refund not found." },
        { status: 404 },
      );
    }

    if (demoMode && refund.order.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        { success: false, message: OWNERSHIP_ERROR },
        { status: 403 },
      );
    }

    const body = await req.json().catch(() => ({}));

    const refundOption: RefundOption =
      body?.refundOption === "ITEMS_PLUS_SHIPPING"
        ? "ITEMS_PLUS_SHIPPING"
        : "ITEMS_ONLY";

    const result = await processRefund(id, refundOption);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("[PROCESS_REFUND_ERROR]", error);

    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json(
        {
          success: false,
          message: "You do not have permission to process refunds.",
        },
        { status: 403 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to process refund.",
      },
      { status: 500 },
    );
  }
}
