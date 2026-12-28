import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

type Params = {
  params: Promise<{ id: string }>;
};

const getOwnershipMessage = (demoVisitorId: string | null) =>
  demoVisitorId === null
    ? "This is a shared demo FAQ and cannot be modified."
    : "You can only modify FAQs created in your own demo session.";

export async function DELETE(req: Request, { params }: Params) {
  const tenant = await getDefaultTenant();

  if (!tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    return NextResponse.json(
      { message: "Your demo session has expired. Please restart the demo." },
      { status: 401 },
    );
  }

  try {
    const faq = await prisma.fAQ.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!faq) {
      return NextResponse.json(
        { message: "This FAQ could not be found. It may have been deleted." },
        { status: 404 },
      );
    }

    if (demoMode && faq.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        { message: getOwnershipMessage(faq.demoVisitorId) },
        { status: 403 },
      );
    }

    const result = await prisma.fAQ.deleteMany({
      where: {
        id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        {
          message: "This FAQ no longer exists. Refresh the page and try again.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE FAQ ERROR:", error);

    return NextResponse.json(
      { message: "Failed to delete FAQ. Please try again." },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request, { params }: Params) {
  const tenant = await getDefaultTenant();

  if (!tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    return NextResponse.json(
      { message: "Your demo session has expired. Please restart the demo." },
      { status: 401 },
    );
  }

  try {
    const faq = await prisma.fAQ.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!faq) {
      return NextResponse.json(
        { message: "This FAQ could not be found. It may have been deleted." },
        { status: 404 },
      );
    }

    if (demoMode && faq.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        { message: getOwnershipMessage(faq.demoVisitorId) },
        { status: 403 },
      );
    }

    const { question, answer, category } = await req.json();

    const result = await prisma.fAQ.updateMany({
      where: {
        id,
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
      return NextResponse.json(
        {
          message: "This FAQ no longer exists. Refresh the page and try again.",
        },
        { status: 404 },
      );
    }

    const updated = await prisma.fAQ.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    return NextResponse.json({ success: true, faq: updated });
  } catch (error) {
    console.error("UPDATE FAQ ERROR:", error);

    return NextResponse.json(
      { message: "Failed to update FAQ. Please try again." },
      { status: 500 },
    );
  }
}
