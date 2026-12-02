import { NextResponse } from "next/server";
import { requireAdminOrOwner } from "@/lib/server/auth";

export async function POST() {
  try {
    await requireAdminOrOwner();

    return NextResponse.json(
      {
        error:
          "This tracking endpoint is deprecated. Use PATCH /api/orders/[id] to update order status.",
      },
      { status: 410 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unauthorized";

    return NextResponse.json(
      { error: message },
      { status: message === "Forbidden" ? 403 : 401 },
    );
  }
}
