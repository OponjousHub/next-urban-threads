import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getLoggedInUserId } from "@/lib/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function GET() {
  try {
    const userId = await getLoggedInUserId();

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

    const refunds = await prisma.refundRequest.findMany({
      where: {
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
      include: {
        items: true,
        order: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(refunds);
  } catch (error) {
    console.error("Fetch customer refunds error:", error);

    return NextResponse.json(
      { message: "Failed to fetch refund history." },
      { status: 500 },
    );
  }
}
