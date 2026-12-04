import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function GET() {
  try {
    const { tenant } = await requireAdminOrOwner();

    const notifications = await prisma.adminNotification.findMany({
      where: {
        tenantId: tenant.id,
        storeMode: tenant.storeMode,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20,
    });

    const unreadCount = await prisma.adminNotification.count({
      where: {
        tenantId: tenant.id,
        storeMode: tenant.storeMode,
        isRead: false,
      },
    });

    return NextResponse.json({
      notifications,
      unreadCount,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load notifications";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("[ADMIN_NOTIFICATIONS_GET]", error);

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
