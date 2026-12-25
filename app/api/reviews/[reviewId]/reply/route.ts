import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function PATCH(
  req: NextRequest,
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
    const { reply } = await req.json();

    if (typeof reply !== "string" || !reply.trim()) {
      return NextResponse.json(
        { message: "The reply field is empty. Please write a reply." },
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

    // Only the visitor who created the review can reply.
    if (demoMode && review.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          error:
            "You can only reply to reviews created during your own demo session.",
        },
        { status: 403 },
      );
    }

    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: {
        reply: reply.trim(),
        repliedAt: new Date(),
      },
    });

    await prisma.reviewModerationHistory.create({
      data: {
        reviewId,
        action: "REPLIED",
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("REVIEW REPLY ERROR:", error);

    return NextResponse.json(
      { error: "Failed to save reply" },
      { status: 500 },
    );
  }
}
