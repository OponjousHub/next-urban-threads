import { prisma } from "@/utils/prisma";
import { NextResponse } from "next/server";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

const PAGE_SIZE = 10;

export async function GET(req: Request) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Your demo session has expired. Please restart the demo." },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedPage = Math.max(1, Number(searchParams.get("page")) || 1);

    // All demo visitors can see every refund belonging to this tenant.
    const where = {
      tenantId: tenant.id,
    };

    const [
      totalRefunds,
      requestedRefunds,
      approvedRefunds,
      processingRefunds,
      refundedRefunds,
      failedRefunds,
    ] = await Promise.all([
      prisma.refundRequest.count({ where }),
      prisma.refundRequest.count({
        where: { ...where, status: "REQUESTED" },
      }),
      prisma.refundRequest.count({
        where: { ...where, status: "APPROVED" },
      }),
      prisma.refundRequest.count({
        where: { ...where, status: "PROCESSING" },
      }),
      prisma.refundRequest.count({
        where: { ...where, status: "REFUNDED" },
      }),
      prisma.refundRequest.count({
        where: { ...where, status: "FAILED" },
      }),
    ]);

    const totalPages = Math.ceil(totalRefunds / PAGE_SIZE);
    const currentPage =
      totalPages === 0 ? 1 : Math.min(requestedPage, totalPages);

    const refunds = await prisma.refundRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        orderId: true,
        status: true,
        requestedAmount: true,
        createdAt: true,
        reason: true,
      },
    });

    return NextResponse.json({
      refunds,
      totalRefunds,
      requestedRefunds,
      approvedRefunds,
      processingRefunds,
      refundedRefunds,
      failedRefunds,
      currentPage,
      totalPages,
      pageSize: PAGE_SIZE,
    });
  } catch (error) {
    console.error("[GET_ADMIN_REFUNDS]", error);

    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json(
        { message: "You do not have permission to view refunds." },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { message: "Failed to retrieve refunds." },
      { status: 500 },
    );
  }
}
