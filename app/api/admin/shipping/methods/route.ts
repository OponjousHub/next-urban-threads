import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function POST(req: Request) {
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

    const body = await req.json();

    const {
      zoneId,
      name,
      description,
      estimatedMinDays,
      estimatedMaxDays,
      active,
    } = body;

    if (!zoneId) {
      return NextResponse.json(
        { message: "Shipping zone is required." },
        { status: 400 },
      );
    }

    if (!name?.trim()) {
      return NextResponse.json(
        { message: "Method name is required." },
        { status: 400 },
      );
    }

    const zone = await prisma.shippingZone.findFirst({
      where: {
        id: zoneId,
        tenantId: tenant.id,
      },
    });

    if (!zone) {
      return NextResponse.json(
        { message: "Shipping zone not found." },
        { status: 404 },
      );
    }

    const existing = await prisma.shippingMethod.findFirst({
      where: {
        tenantId: tenant.id,
        zoneId,
        name: {
          equals: name.trim(),
          mode: "insensitive",
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          message:
            "A shipping method with this name already exists in this zone.",
        },
        { status: 409 },
      );
    }

    const method = await prisma.shippingMethod.create({
      data: {
        tenantId: tenant.id,
        demoVisitorId: demoMode ? demoVisitorId : null,
        zoneId,
        name: name.trim(),
        description: description?.trim() || null,
        estimatedMinDays,
        estimatedMaxDays,
        active: active ?? true,
      },
    });

    return NextResponse.json(method, { status: 201 });
  } catch (error) {
    console.error("[CREATE_SHIPPING_METHOD]", error);

    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json(
        { message: "You do not have permission to manage shipping methods." },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { message: "Failed to create shipping method." },
      { status: 500 },
    );
  }
}
