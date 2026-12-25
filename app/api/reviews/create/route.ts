import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getAuthPayload } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { AdminNotificationService } from "@/app/lib/admin/admin-notification-service";

export async function POST(req: Request) {
  try {
    const { rating, title, comment, productId } = await req.json();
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

    if (!productId || typeof productId !== "string") {
      return NextResponse.json(
        { message: "Product is required" },
        { status: 400 },
      );
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ message: "Invalid rating" }, { status: 400 });
    }

    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { message: "Review title is required" },
        { status: 400 },
      );
    }

    if (typeof comment !== "string" || !comment.trim()) {
      return NextResponse.json(
        { message: "Review comment is required" },
        { status: 400 },
      );
    }

    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        tenantId: tenant.id,
        ...(demoMode
          ? { OR: [{ demoVisitorId }, { demoVisitorId: null }] }
          : {}),
      },
      select: { id: true, name: true },
    });

    if (!product) {
      return NextResponse.json(
        { message: "Product not found." },
        { status: 404 },
      );
    }

    const existingReview = await prisma.review.findUnique({
      where: {
        userId_productId: { userId, productId },
      },
      select: { id: true },
    });

    if (existingReview) {
      return NextResponse.json(
        {
          message: "You have already reviewed this product.",
          reviewId: existingReview.id,
        },
        { status: 409 },
      );
    }

    const hasPurchased = await prisma.order.findFirst({
      where: {
        userId,
        tenantId: tenant.id,
        paymentStatus: "PAID",
        status: "DELIVERED",
        ...(demoMode ? { demoVisitorId } : {}),
        items: { some: { productId } },
      },
      include: {
        user: { select: { id: true } },
      },
    });

    if (!hasPurchased) {
      return NextResponse.json(
        {
          message: "Only customers who purchased this item can write a review",
        },
        { status: 403 },
      );
    }

    const review = await prisma.review.create({
      data: {
        rating,
        title: title.trim(),
        comment: comment.trim(),
        userId,
        productId,
        tenantId: tenant.id,
        orderId: hasPurchased.id,
        verifiedPurchase: true,
        status: "APPROVED",
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });

    await AdminNotificationService.notify({
      type: "NEW_REVIEW",
      title: "â­ New Review",
      message: `${user?.name ?? "A customer"} left a review for ${product.name}.`,
      link: `/admin/reviews/${review.id}`,
      metadata: {
        reviewId: review.id,
        productId: product.id,
        productName: product.name,
        customerId: hasPurchased.user?.id,
        customerName: user?.name,
      },
    });

    const stats = await prisma.review.aggregate({
      where: {
        productId,
        tenantId: tenant.id,
        status: "APPROVED",
        ...(demoMode ? { demoVisitorId } : {}),
      },
      _avg: { rating: true },
      _count: { _all: true },
    });

    await prisma.product.updateMany({
      where: {
        id: productId,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
      data: {
        averageRating: stats._avg?.rating ?? 0,
        reviewCount: stats._count._all,
      },
    });

    return NextResponse.json(
      { message: "Review submitted successfully", review },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("CREATE REVIEW ERROR:", error);

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { message: "You have already reviewed this product." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { message: "Error creating review" },
      { status: 500 },
    );
  }
}
