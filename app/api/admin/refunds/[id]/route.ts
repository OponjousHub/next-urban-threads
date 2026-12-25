import { prisma } from "@/utils/prisma";
import { NextResponse } from "next/server";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { tenant } = await requireAdminOrOwner();

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    return NextResponse.json(
      { message: "Demo session expired. Please restart the demo." },
      { status: 403 },
    );
  }

  const param = await params;

  const refund = await prisma.refundRequest.findFirst({
    where: {
      id: param.id,
      tenantId: tenant.id,
      ...(demoMode ? { order: { is: { demoVisitorId } } } : {}),
    },
    include: {
      order: {
        select: {
          id: true,
          totalAmount: true,
          shippingCost: true,
          currency: true,
        },
      },
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  if (!refund) {
    return NextResponse.json({ message: "Refund not found." }, { status: 404 });
  }

  return NextResponse.json(refund);
}
