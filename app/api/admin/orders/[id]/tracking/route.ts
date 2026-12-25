import { NextResponse } from "next/server";
import { OrderStatus, TrackingEventType } from "@prisma/client";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const param = await params;

  try {
    const { tenant } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired. Please restart the demo." },
        { status: 403 },
      );
    }

    const defaultTenant = await getDefaultTenant();

    if (!defaultTenant || defaultTenant.id !== tenant.id) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const order = await prisma.order.findFirst({
      where: {
        id: param.id,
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

    // Demo visitors can only update orders they placed.
    if (demoMode && order.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          error:
            "This is a read-only order. You can only update orders placed during your own demo session.",
        },
        { status: 403 },
      );
    }

    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 },
      );
    }

    const { status, title, description, location, type } = body;

    if (!title || typeof title !== "string") {
      return NextResponse.json(
        { error: "Tracking title is required" },
        { status: 400 },
      );
    }

    if (status && !Object.values(OrderStatus).includes(status)) {
      return NextResponse.json(
        { error: "Invalid order status" },
        { status: 400 },
      );
    }

    const eventType = type || TrackingEventType.STATUS_CHANGE;

    if (!Object.values(TrackingEventType).includes(eventType)) {
      return NextResponse.json(
        { error: "Invalid tracking event type" },
        { status: 400 },
      );
    }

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
          data: { status },
        });
      }

      return trackingEvent;
    });

    return NextResponse.json(event);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unauthorized";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("ADMIN ORDER TRACKING ERROR:", error);

    return NextResponse.json(
      { error: "Failed to create tracking event" },
      { status: 500 },
    );
  }
}
