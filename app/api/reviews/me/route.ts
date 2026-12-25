import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getAuthPayload } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId");

    if (!orderId) {
      return NextResponse.json(
        { message: "Order ID required" },
        { status: 400 },
      );
    }

    const { userId, tenant } = await getAuthPayload();

    if (!userId || !tenant?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Demo session expired" },
        { status: 401 },
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
      include: {
        items: { select: { productId: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    const productIds = order.items.map((item) => item.productId);

    const reviews = await prisma.review.findMany({
      where: {
        userId,
        tenantId: tenant.id,
        productId: { in: productIds },
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    return NextResponse.json(reviews);
  } catch (error) {
    console.error("Failed to fetch customer reviews:", error);
    return NextResponse.json(
      { message: "Failed to fetch reviews" },
      { status: 500 },
    );
  }
}
