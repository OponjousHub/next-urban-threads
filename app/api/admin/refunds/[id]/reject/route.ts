import { rejectRefund } from "@/app/lib/refunds/refund.service";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminOrOwner();

    const { id } = await params;
    const body = await req.json();

    const reason = body?.reason;

    if (typeof reason !== "string" || !reason.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "A reason is required when rejecting a refund.",
        },
        { status: 400 },
      );
    }

    const result = await rejectRefund(id, reason);

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reject refund.";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { success: false, message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("REJECT REFUND ERROR:", error);

    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
