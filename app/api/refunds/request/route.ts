import { NextResponse } from "next/server";
import { submitRefundRequest } from "@/app/lib/refunds/refund.service";
import { getLoggedInUserId } from "@/lib/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function POST(req: Request) {
  try {
    const userId = await getLoggedInUserId();

    if (!userId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const tenant = await getDefaultTenant();

    if (!tenant) {
      return NextResponse.json(
        { message: "Default tenant not found" },
        { status: 404 },
      );
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Your demo session has expired. Please restart the demo." },
        { status: 401 },
      );
    }

    const body = await req.json();

    const refund = await submitRefundRequest(body, userId, demoVisitorId);

    return NextResponse.json(refund);
  } catch (error) {
    console.error("Refund request error:", error);

    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Failed to submit refund request.",
      },
      { status: 400 },
    );
  }
}
