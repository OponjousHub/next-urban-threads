import { cancelRefund } from "@/app/lib/refunds/refund.service";
import { getLoggedInUserId } from "@/lib/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await getLoggedInUserId();
    const { id } = await params;

    if (!userId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const tenant = await getDefaultTenant();

    if (!tenant) {
      return NextResponse.json(
        { message: "Default tenant not found" },
        { status: 404 },
      );
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Your demo session has expired. Please restart the demo." },
        { status: 401 },
      );
    }

    const refund = await prisma.refundRequest.findFirst({
      where: {
        id,
        userId,
        tenantId: tenant.id,
        ...(demoMode
          ? {
              order: {
                is: { demoVisitorId },
              },
            }
          : {}),
      },
      select: { id: true },
    });

    if (!refund) {
      return NextResponse.json(
        { message: "Refund request not found." },
        { status: 404 },
      );
    }

    const result = await cancelRefund(id, userId);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Cancel refund error:", error);

    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Failed to cancel refund request.",
      },
      { status: 400 },
    );
  }
}
