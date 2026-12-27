import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { rejectRefund } from "@/app/lib/refunds/refund.service";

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

    const body = await req.json();
    const reason = body?.reason;

    if (typeof reason !== "string" || !reason.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "A reason is required when rejecting a refund.",
        },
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

    const result = await rejectRefund(id, reason);

    return NextResponse.json(result);
  } catch (error) {
    console.error("[REJECT_REFUND_ERROR]", error);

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
          message: "You do not have permission to reject refunds.",
        },
        { status: 403 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to reject refund.",
      },
      { status: 500 },
    );
  }
}
