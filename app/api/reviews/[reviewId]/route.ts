import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ reviewId: string }> },
) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired. Please restart the demo." },
        { status: 403 },
      );
    }

    const { reviewId } = await params;
    const { status } = await req.json();

    if (status !== "APPROVED" && status !== "REJECTED") {
      return NextResponse.json(
        { error: "Invalid review status" },
        { status: 400 },
      );
    }

    // Find the review without filtering by visitor.
    const review = await prisma.review.findFirst({
      where: {
        id: reviewId,
        tenantId: tenant.id,
      },
    });

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    // Only the visitor who created the review can moderate it.
    if (demoMode && review.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          error:
            "You can only approve or reject reviews created during your own demo session.",
        },
        { status: 403 },
      );
    }

    const updated = await prisma.review.update({
      where: { id: review.id },
      data: { status },
    });

    await prisma.reviewModerationHistory.create({
      data: {
        reviewId,
        action: status === "APPROVED" ? "APPROVED" : "REJECTED",
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("UPDATE REVIEW ERROR:", error);

    return NextResponse.json(
      { error: "Failed to update review" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ reviewId: string }> },
) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired. Please restart the demo." },
        { status: 403 },
      );
    }

    const { reviewId } = await params;

    // Find the review without filtering by visitor.
    const review = await prisma.review.findFirst({
      where: {
        id: reviewId,
        tenantId: tenant.id,
      },
    });

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    // Only the visitor who created the review can delete it.
    if (demoMode && review.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          error:
            "You can only delete reviews created during your own demo session.",
        },
        { status: 403 },
      );
    }

    await prisma.$transaction([
      prisma.reviewModerationHistory.deleteMany({
        where: { reviewId },
      }),
      prisma.review.delete({
        where: { id: reviewId },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE REVIEW ERROR:", error);

    return NextResponse.json(
      { error: "Failed to delete review" },
      { status: 500 },
    );
  }
}
