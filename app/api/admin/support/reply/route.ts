import { NextResponse } from "next/server";
import { sendEmail } from "@/app/lib/email/sendEmail";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { ContactSupportEmail } from "@/app/lib/email/template/contact-support";

export async function POST(req: Request) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const { email, name, message } = await req.json();

    if (
      typeof email !== "string" ||
      typeof name !== "string" ||
      typeof message !== "string" ||
      !email.trim() ||
      !name.trim() ||
      !message.trim()
    ) {
      return NextResponse.json(
        { error: "Valid email, name and message are required." },
        { status: 400 },
      );
    }

    const template = ContactSupportEmail({
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
      tenantName: tenant.name,
      isReply: true,
    });

    await sendEmail({
      to: email.trim(),
      subject: template.subject,
      html: template.html,
      category: "support",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to send reply.";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("[SUPPORT_REPLY_ERROR]", error);

    return NextResponse.json(
      { error: "Failed to send reply." },
      { status: 500 },
    );
  }
}
