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
      { message: "You do not have permission to manage shipping rates." },
      { status: 403 },
    );
  }

  return null;
}

/**
 * UPDATE SHIPPING RATE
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
      methodId,
      name,
      description,
      amount,
      minOrderAmount,
      maxOrderAmount,
      minWeight,
      maxWeight,
      priority,
      active,
      isDefault,
    } = body;

    if (!zoneId) {
      return NextResponse.json(
        { message: "Shipping zone is required." },
        { status: 400 },
      );
    }

    if (!methodId) {
      return NextResponse.json(
        { message: "Shipping method is required." },
        { status: 400 },
      );
    }

    if (!name?.trim()) {
      return NextResponse.json(
        { message: "Rate name is required." },
        { status: 400 },
      );
    }

    if (
      amount === undefined ||
      amount === null ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) < 0
    ) {
      return NextResponse.json(
        { message: "Shipping amount is invalid." },
        { status: 400 },
      );
    }

    const existingRate = await prisma.shippingRate.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!existingRate) {
      return NextResponse.json(
        { message: "Shipping rate not found." },
        { status: 404 },
      );
    }

    if (demoMode && existingRate.demoVisitorId !== demoVisitorId) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    const method = await prisma.shippingMethod.findFirst({
      where: {
        id: methodId,
        tenantId: tenant.id,
        zoneId,
      },
    });

    if (!method) {
      return NextResponse.json(
        { message: "Shipping method not found." },
        { status: 404 },
      );
    }

    const duplicate = await prisma.shippingRate.findFirst({
      where: {
        tenantId: tenant.id,
        methodId,
        id: { not: id },
        name: {
          equals: name.trim(),
          mode: "insensitive",
        },
      },
    });

    if (duplicate) {
      return NextResponse.json(
        {
          message:
            "Another shipping rate with this name already exists for this shipping method.",
        },
        { status: 409 },
      );
    }

    if (
      minOrderAmount != null &&
      maxOrderAmount != null &&
      Number(minOrderAmount) > Number(maxOrderAmount)
    ) {
      return NextResponse.json(
        {
          message: "Minimum order amount cannot exceed maximum order amount.",
        },
        { status: 400 },
      );
    }

    if (
      minWeight != null &&
      maxWeight != null &&
      Number(minWeight) > Number(maxWeight)
    ) {
      return NextResponse.json(
        {
          message: "Minimum weight cannot exceed maximum weight.",
        },
        { status: 400 },
      );
    }

    const updatedRate = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.shippingRate.updateMany({
          where: {
            tenantId: tenant.id,
            methodId,
            id: { not: id },
            isDefault: true,
            ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
          },
          data: {
            isDefault: false,
          },
        });
      }

      const result = await tx.shippingRate.updateMany({
        where: {
          id,
          tenantId: tenant.id,
          ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
        },
        data: {
          zoneId,
          methodId,
          name: name.trim(),
          description: description?.trim() || null,
          amount,
          minOrderAmount: minOrderAmount ?? null,
          maxOrderAmount: maxOrderAmount ?? null,
          minWeight: minWeight ?? null,
          maxWeight: maxWeight ?? null,
          priority: priority ?? 1,
          active: active ?? true,
          isDefault: isDefault ?? false,
        },
      });

      if (result.count === 0) {
        throw new Error("SHIPPING_RATE_OWNERSHIP");
      }

      return tx.shippingRate.findFirst({
        where: {
          id,
          tenantId: tenant.id,
        },
      });
    });

    return NextResponse.json(updatedRate);
  } catch (error) {
    if (error instanceof Error && error.message === "SHIPPING_RATE_OWNERSHIP") {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    console.error("[UPDATE_SHIPPING_RATE]", error);

    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    return NextResponse.json(
      { message: "Failed to update shipping rate." },
      { status: 500 },
    );
  }
}

/**
 * DELETE SHIPPING RATE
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

    const rate = await prisma.shippingRate.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!rate) {
      return NextResponse.json(
        { message: "Shipping rate not found." },
        { status: 404 },
      );
    }

    if (demoMode && rate.demoVisitorId !== demoVisitorId) {
      return NextResponse.json({ message: OWNERSHIP_ERROR }, { status: 403 });
    }

    const result = await prisma.shippingRate.deleteMany({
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
    console.error("[DELETE_SHIPPING_RATE]", error);

    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    return NextResponse.json(
      { message: "Failed to delete shipping rate." },
      { status: 500 },
    );
  }
}
