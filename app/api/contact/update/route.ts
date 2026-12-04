import { prisma } from "@/utils/prisma";
import { NextResponse } from "next/server";
import { ContactStatus } from "@prisma/client";
import { requireAdminOrOwner } from "@/lib/server/auth";

const allowedStatuses = ["UNREAD", "READ", "RESOLVED", "HIGH_PRIORITY"];

export async function POST(req: Request) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const { id, status } = await req.json();

    if (
      typeof id !== "string" ||
      !id.trim() ||
      !allowedStatuses.includes(status)
    ) {
      return NextResponse.json(
        { error: "Invalid message ID or status." },
        { status: 400 },
      );
    }

    const contact = await prisma.contact.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        storeMode: tenant.storeMode,
      },
    });

    if (!contact) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 },
      );
    }

    const updateData =
      status === "HIGH_PRIORITY"
        ? { priority: "HIGH" as const }
        : { status: status as ContactStatus };

    const updated = await prisma.contact.update({
      where: {
        id: contact.id,
      },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      updated,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update message.";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("[UPDATE_SUPPORT_MESSAGE]", error);

    return NextResponse.json(
      { error: "Failed to update support message." },
      { status: 500 },
    );
  }
}
