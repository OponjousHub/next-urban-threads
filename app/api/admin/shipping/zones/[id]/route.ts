import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const OWNERSHIP_ERROR =
  "You can only manage records created during your own demo session.";

function handleAuthError(error: unknown) {
  if (error instanceof Error && error.message === "Unauthorized") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (error instanceof Error && error.message === "Forbidden") {
    return NextResponse.json(
      { message: "You do not have permission to manage shipping zones." },
      { status: 403 },
    );
  }

  return null;
}

/**
 * UPDATE SHIPPING ZONE
 */
export async function PATCH(req: Request, { params }: RouteContext) {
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

    const { id } = await params;
    const body = await req.json();

    const { name, description, country, states, active } = body;

    if (!name?.trim()) {
      return NextResponse.json(
        { message: "Zone name is required." },
        { status: 400 },
      );
    }

    const zone = await prisma.shippingZone.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!zone) {
      return NextResponse.json(
        { message: "Shipping zone not found." },
        { status: 404 },
      );
    }

    if (demoMode && zone.demoVisitorId !== demoVisitorId) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    const existing = await prisma.shippingZone.findFirst({
      where: {
        tenantId: tenant.id,
        id: { not: id },
        name: {
          equals: name.trim(),
          mode: "insensitive",
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { message: "Another shipping zone already uses this name." },
        { status: 409 },
      );
    }

    const result = await prisma.shippingZone.updateMany({
      where: {
        id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
      },
      data: {
        name: name.trim(),
        country,
        states,
        description: description?.trim() || null,
        active,
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    const updatedZone = await prisma.shippingZone.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    return NextResponse.json(updatedZone);
  } catch (error) {
    console.error("[UPDATE_SHIPPING_ZONE]", error);

    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    return NextResponse.json(
      { message: "Failed to update shipping zone." },
      { status: 500 },
    );
  }
}

/**
 * DELETE SHIPPING ZONE
 */
export async function DELETE(req: Request, { params }: RouteContext) {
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

    const { id } = await params;

    const zone = await prisma.shippingZone.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        methods: true,
      },
    });

    if (!zone) {
      return NextResponse.json(
        { message: "Shipping zone not found." },
        { status: 404 },
      );
    }

    if (demoMode && zone.demoVisitorId !== demoVisitorId) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    if (zone.methods.length > 0) {
      return NextResponse.json(
        {
          message: "Remove all shipping methods before deleting this zone.",
        },
        { status: 400 },
      );
    }

    const result = await prisma.shippingZone.deleteMany({
      where: {
        id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_SHIPPING_ZONE]", error);

    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    return NextResponse.json(
      { message: "Failed to delete shipping zone." },
      { status: 500 },
    );
  }
}
