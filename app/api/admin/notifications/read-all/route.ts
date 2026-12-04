import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function POST() {
  try {
    const { tenant } = await requireAdminOrOwner();

    const result = await prisma.adminNotification.updateMany({
      where: {
        tenantId: tenant.id,
        storeMode: tenant.storeMode,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      updated: result.count,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to mark notifications as read.";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("[ADMIN_NOTIFICATIONS_READ_ALL]", error);

    return NextResponse.json(
      { error: "Failed to mark notifications as read." },
      { status: 500 },
    );
  }
}
