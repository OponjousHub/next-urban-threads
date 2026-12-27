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
      { message: "You do not have permission to manage shipping methods." },
      { status: 403 },
    );
  }

  return null;
}

/**
 * UPDATE SHIPPING METHOD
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

    const method = await prisma.shippingMethod.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!method) {
      return NextResponse.json(
        { message: "Shipping method not found." },
        { status: 404 },
      );
    }

    if (demoMode && method.demoVisitorId !== demoVisitorId) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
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
        id: { not: id },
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
            "Another shipping method with this name already exists in this zone.",
        },
        { status: 409 },
      );
    }

    const result = await prisma.shippingMethod.updateMany({
      where: {
        id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
      },
      data: {
        zoneId,
        name: name.trim(),
        description: description?.trim() || null,
        estimatedMinDays,
        estimatedMaxDays,
        active,
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    const updatedMethod = await prisma.shippingMethod.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    return NextResponse.json(updatedMethod);
  } catch (error) {
    console.error("[UPDATE_SHIPPING_METHOD]", error);

    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    return NextResponse.json(
      { message: "Failed to update shipping method." },
      { status: 500 },
    );
  }
}

/**
 * DELETE SHIPPING METHOD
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

    const method = await prisma.shippingMethod.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      include: {
        rates: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!method) {
      return NextResponse.json(
        { message: "Shipping method not found." },
        { status: 404 },
      );
    }

    if (demoMode && method.demoVisitorId !== demoVisitorId) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    if (method.rates.length > 0) {
      return NextResponse.json(
        {
          message:
            "Delete all shipping rates before deleting this shipping method.",
        },
        { status: 400 },
      );
    }

    const result = await prisma.shippingMethod.deleteMany({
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
    console.error("[DELETE_SHIPPING_METHOD]", error);

    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    return NextResponse.json(
      { message: "Failed to delete shipping method." },
      { status: 500 },
    );
  }
}
