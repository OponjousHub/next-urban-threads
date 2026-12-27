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

    const existing = await prisma.shippingRate.findFirst({
      where: {
        tenantId: tenant.id,
        methodId,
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
            "A shipping rate with this name already exists for this shipping method.",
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

    const rate = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.shippingRate.updateMany({
          where: {
            tenantId: tenant.id,
            methodId,
            isDefault: true,
            ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
          },
          data: {
            isDefault: false,
          },
        });
      }

      return tx.shippingRate.create({
        data: {
          tenantId: tenant.id,
          demoVisitorId: demoMode ? demoVisitorId : null,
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
    });

    return NextResponse.json(rate, { status: 201 });
  } catch (error) {
    console.error("[CREATE_SHIPPING_RATE]", error);

    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json(
        { message: "You do not have permission to manage shipping rates." },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { message: "Failed to create shipping rate." },
      { status: 500 },
    );
  }
}
