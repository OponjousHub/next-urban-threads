import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { OrderStatus, TrackingEventType } from "@prisma/client";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { requireAdminOrOwner } from "@/lib/server/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ============================================================
// GET TRACKING EVENTS
// All demo visitors can view tenant orders and their tracking.
// ============================================================

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const tenant = await getDefaultTenant();

    if (!tenant) {
      return NextResponse.json(
        { error: "Default tenant not found" },
        { status: 404 },
      );
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired. Please restart the demo." },
        { status: 403 },
      );
    }

    // Allow viewing any order belonging to this tenant.
    const order = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        status: true,
        demoVisitorId: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const events = await prisma.orderTrackingEvent.findMany({
      where: {
        orderId: order.id,
        tenantId: tenant.id,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return NextResponse.json({
      orderStatus: order.status,
      canManage: !demoMode || order.demoVisitorId === demoVisitorId,
      events,
    });
  } catch (error) {
    console.error("GET TRACKING EVENTS ERROR:", error);

    return NextResponse.json(
      { error: "Failed to fetch tracking" },
      { status: 500 },
    );
  }
}

// ============================================================
// POST MANUAL TRACKING EVENT
// Only the visitor who created the order can update it.
// ============================================================

export async function POST(req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;

    let tenant;

    try {
      ({ tenant } = await requireAdminOrOwner());
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unauthorized";

      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired. Please restart the demo." },
        { status: 403 },
      );
    }

    // Find the tenant order without filtering by visitor.
    const order = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        demoVisitorId: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Enforce ownership separately so foreign orders return 403.
    if (demoMode && order.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          error:
            "You cannot update this order because you did not place it during your demo session.",
        },
        { status: 403 },
      );
    }

    const body = await req.json();
    const { title, description, location, type, status } = body;

    if (!title || typeof title !== "string") {
      return NextResponse.json(
        { error: "A tracking event title is required." },
        { status: 400 },
      );
    }

    if (status !== undefined && !Object.values(OrderStatus).includes(status)) {
      return NextResponse.json(
        { error: "Invalid order status." },
        { status: 400 },
      );
    }

    const eventType =
      type && Object.values(TrackingEventType).includes(type)
        ? type
        : TrackingEventType.STATUS_CHANGE;

    const event = await prisma.$transaction(async (tx) => {
      const trackingEvent = await tx.orderTrackingEvent.create({
        data: {
          orderId: order.id,
          tenantId: tenant.id,
          type: eventType,
          status: status || undefined,
          title,
          description,
          location,
        },
      });

      if (status) {
        await tx.order.updateMany({
          where: {
            id: order.id,
            tenantId: tenant.id,
            ...(demoMode ? { demoVisitorId } : {}),
          },
          data: {
            status,
          },
        });
      }

      return trackingEvent;
    });

    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    console.error("CREATE TRACKING EVENT ERROR:", error);

    return NextResponse.json(
      { error: "Failed to create tracking event" },
      { status: 500 },
    );
  }
}
