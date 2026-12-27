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

    const { name, description, country, states, active } = body;

    if (!name?.trim()) {
      return NextResponse.json(
        { message: "Zone name is required." },
        { status: 400 },
      );
    }

    const existing = await prisma.shippingZone.findFirst({
      where: {
        tenantId: tenant.id,
        name: {
          equals: name.trim(),
          mode: "insensitive",
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { message: "A shipping zone with this name already exists." },
        { status: 409 },
      );
    }

    const zone = await prisma.shippingZone.create({
      data: {
        tenantId: tenant.id,
        demoVisitorId: demoMode ? demoVisitorId : null,
        name: name.trim(),
        country,
        states,
        description: description?.trim() || null,
        active: active ?? true,
      },
    });

    return NextResponse.json(zone, { status: 201 });
  } catch (error) {
    console.error("[CREATE_SHIPPING_ZONE]", error);

    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json(
        { message: "You do not have permission to manage shipping zones." },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { message: "Failed to create shipping zone." },
      { status: 500 },
    );
  }
}
