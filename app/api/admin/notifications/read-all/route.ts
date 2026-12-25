import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function POST() {
  try {
    const { tenant, user } = await requireAdminOrOwner();

    const result = await prisma.adminNotification.updateMany({
      where: {
        tenantId: tenant.id,
        adminId: user.id,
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
    console.error("[ADMIN_NOTIFICATIONS_READ_ALL]", error);

    const message =
      error instanceof Error ? error.message : "Internal server error";

    if (message === "Unauthorized") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    if (message === "Forbidden") {
      return NextResponse.json({ error: message }, { status: 403 });
    }

    return NextResponse.json(
      { error: "Failed to mark notifications as read" },
      { status: 500 },
    );
  }
}
