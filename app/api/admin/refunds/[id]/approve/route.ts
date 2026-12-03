import { approveRefund } from "@/app/lib/refunds/refund.service";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminOrOwner();

    const { id } = await params;
    const result = await approveRefund(id);

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to approve refund.";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { success: false, message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("APPROVE REFUND ERROR:", error);

    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
