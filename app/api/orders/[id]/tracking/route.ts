import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { TrackingEventType } from "@prisma/client";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { requireAdminOrOwner } from "@/lib/server/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// ============================================================
// GET TRACKING EVENTS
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

    // Confirm the order belongs to this visitor in demo mode.
    const order = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
      select: {
        id: true,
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

    return NextResponse.json(events);
  } catch (error) {
    console.error("GET TRACKING EVENTS ERROR:", error);

    return NextResponse.json(
      {
        error: "Failed to fetch tracking",
      },
      { status: 500 },
    );
  }
}

// ============================================================
// POST MANUAL TRACKING EVENT
// ============================================================

export async function POST(req: Request, { params }: RouteContext) {
  try {
    const { id } = await params;

    // Require an authenticated administrator or owner.
    let user;
    let tenant;

    try {
      ({ user, tenant } = await requireAdminOrOwner());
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

    const body = await req.json();

    const { title, description, location, type, status } = body;

    // Confirm the order belongs to this tenant and visitor.
    const order = await prisma.order.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
      select: {
        id: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const event = await prisma.orderTrackingEvent.create({
      data: {
        orderId: order.id,
        tenantId: tenant.id,
        type: type || TrackingEventType.STATUS_CHANGE,
        status: status || undefined,
        title,
        description,
        location,
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    console.error("CREATE TRACKING EVENT ERROR:", error);

    return NextResponse.json(
      {
        error: "Failed to create tracking event",
      },
      { status: 500 },
    );
  }
}
