import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const tenant = await getDefaultTenant();
  if (!tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const param = await params;
  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await prisma.fAQ.deleteMany({
      where: {
        id: param.id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ error: "FAQ not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete FAQ" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const tenant = await getDefaultTenant();
  if (!tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const param = await params;
  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { question, answer, category } = await req.json();

  try {
    const result = await prisma.fAQ.updateMany({
      where: {
        id: param.id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
      data: {
        ...(question !== undefined && { question }),
        ...(answer !== undefined && { answer }),
        ...(category !== undefined && { category }),
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ error: "FAQ not found" }, { status: 404 });
    }

    const updated = await prisma.fAQ.findFirst({
      where: { id: param.id, tenantId: tenant.id },
    });

    return NextResponse.json({ success: true, faq: updated });
  } catch {
    return NextResponse.json(
      { error: "Failed to update FAQ" },
      { status: 500 },
    );
  }
}