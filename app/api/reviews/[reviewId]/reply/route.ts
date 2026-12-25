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
        { error: "Demo session expired" },
        { status: 401 },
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

    const review = await prisma.review.findFirst({
      where: {
        id: reviewId,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: {
        reply: reply.trim(),
        repliedAt: new Date(),
      },
    });

    await prisma.reviewModerationHistory.create({
      data: { reviewId, action: "REPLIED" },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to save reply" },
      { status: 500 },
    );
  }
}
