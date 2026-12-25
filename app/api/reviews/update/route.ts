import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getAuthPayload } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function PATCH(req: Request) {
  try {
    const { rating, title, comment, reviewId } = await req.json();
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

    if (
      !reviewId ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      typeof title !== "string" ||
      !title.trim() ||
      typeof comment !== "string" ||
      !comment.trim()
    ) {
      return NextResponse.json(
        { message: "Invalid review details" },
        { status: 400 },
      );
    }

    const existing = await prisma.review.findFirst({
      where: {
        id: reviewId,
        userId,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    if (!existing) {
      return NextResponse.json(
        { message: "Review not found" },
        { status: 404 },
      );
    }

    const review = await prisma.review.update({
      where: { id: existing.id },
      data: {
        rating,
        title: title.trim(),
        comment: comment.trim(),
        status: "APPROVED",
      },
    });

    const stats = await prisma.review.aggregate({
      where: {
        productId: review.productId,
        tenantId: tenant.id,
        status: "APPROVED",
        ...(demoMode ? { demoVisitorId } : {}),
      },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.updateMany({
      where: {
        id: review.productId,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
      data: {
        averageRating: stats._avg.rating ?? 0,
        reviewCount: stats._count.rating,
      },
    });

    return NextResponse.json(review);
  } catch (error) {
    console.error("Failed to update review:", error);
    return NextResponse.json(
      { message: "Failed to update review" },
      { status: 500 },
    );
  }
}
