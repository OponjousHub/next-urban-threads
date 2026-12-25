import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function POST(req: Request) {
  try {
    const { tenant, user } = await requireAdminOrOwner();

    const body = await req.json();
    const notificationId = body?.notificationId;

    if (typeof notificationId !== "string" || !notificationId.trim()) {
      return NextResponse.json(
        { error: "Notification ID is required" },
        { status: 400 },
      );
    }

    const notification = await prisma.adminNotification.findFirst({
      where: {
        id: notificationId,
        tenantId: tenant.id,
      },
    });

    if (!notification) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404 },
      );
    }

    // A baseline notification is visible but must never be modified.
    if (notification.adminId !== user.id) {
      return NextResponse.json({
        success: true,
        notification: {
          ...notification,
          isRead: true,
        },
      });
    }

    const updatedNotification = await prisma.adminNotification.update({
      where: {
        id: notification.id,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      notification: updatedNotification,
    });
  } catch (error) {
    console.error("[ADMIN_NOTIFICATION_READ]", error);

    const message =
      error instanceof Error ? error.message : "Internal server error";

    if (message === "Unauthorized") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    if (message === "Forbidden") {
      return NextResponse.json({ error: message }, { status: 403 });
    }

    return NextResponse.json(
      { error: "Failed to mark notification as read" },
      { status: 500 },
    );
  }
}
