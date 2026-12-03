import { NextResponse } from "next/server";
import { processRefund } from "@/app/lib/refunds/refund.service";
import { requireAdminOrOwner } from "@/lib/server/auth";

type RefundOption = "ITEMS_ONLY" | "ITEMS_PLUS_SHIPPING";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminOrOwner();

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Refund ID is required.",
        },
        { status: 400 },
      );
    }

    const body = await req.json().catch(() => ({}));

    const refundOption: RefundOption =
      body?.refundOption === "ITEMS_PLUS_SHIPPING"
        ? "ITEMS_PLUS_SHIPPING"
        : "ITEMS_ONLY";

    const result = await processRefund(id, refundOption);

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to process refund.";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { success: false, message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("[PROCESS_REFUND_ERROR]", error);

    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
