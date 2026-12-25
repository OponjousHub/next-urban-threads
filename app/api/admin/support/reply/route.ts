import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { sendEmail } from "@/app/lib/email/sendEmail";
import { ContactSupportEmail } from "@/app/lib/email/template/contact-support";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function POST(req: Request) {
  try {
    const { tenant } = await requireAdminOrOwner();
    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired" },
        { status: 401 },
      );
    }

    const { id, email, name, message } = await req.json();

    if (!id || !email || !name || !message?.trim()) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const contact = await prisma.contact.findFirst({
      where: {
        id,
        tenantId: tenant.id,
      },
    });

    if (!contact) {
      return NextResponse.json(
        { error: "Support message not found" },
        { status: 404 },
      );
    }

    if (demoMode && contact.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          error:
            "You can only reply to messages created during your own demo session.",
        },
        { status: 403 },
      );
    }

    if (contact.email !== email) {
      return NextResponse.json(
        { error: "Support message not found" },
        { status: 404 },
      );
    }

    const template = ContactSupportEmail({
      name: contact.name,
      email: contact.email,
      message: message.trim(),
      tenantName: tenant.name,
      isReply: true,
    });

    await sendEmail({
      to: contact.email,
      subject: template.subject,
      html: template.html,
      category: "support",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to send reply" },
      { status: 500 },
    );
  }
}
