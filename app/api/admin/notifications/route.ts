import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function GET() {
  try {
    const { tenant, user } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";

    let baselineAdminIds: string[] = [];

    if (demoMode) {
      const baselineAdmins = await prisma.user.findMany({
        where: {
          tenantId: tenant.id,
          role: { in: ["ADMIN", "OWNER"] },
          demoVisitorId: null,
          deletedAt: null,
        },
        select: { id: true },
      });

      baselineAdminIds = baselineAdmins.map((admin) => admin.id);
    }

    const visibleAdminIds = [
      user.id,
      ...baselineAdminIds.filter((id) => id !== user.id),
    ];

    const notifications = await prisma.adminNotification.findMany({
      where: {
        tenantId: tenant.id,
        adminId: { in: visibleAdminIds },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20,
    });

    const unreadCount = await prisma.adminNotification.count({
      where: {
        tenantId: tenant.id,
        adminId: user.id,
        isRead: false,
      },
    });

    return NextResponse.json({
      notifications: notifications.map((notification) => ({
        ...notification,
        // Shared baseline notifications are read-only.
        isRead:
          demoMode && notification.adminId !== user.id
            ? true
            : notification.isRead,
      })),
      unreadCount,
    });
  } catch (error) {
    console.error("[ADMIN_NOTIFICATIONS_GET]", error);

    const message =
      error instanceof Error ? error.message : "Internal server error";

    if (message === "Unauthorized") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    if (message === "Forbidden") {
      return NextResponse.json({ error: message }, { status: 403 });
    }

    return NextResponse.json(
      {
        error: "Failed to load notifications",
        notifications: [],
        unreadCount: 0,
      },
      { status: 500 },
    );
  }
}
