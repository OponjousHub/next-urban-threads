import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getLoggedInUserId } from "@/lib/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { ContactSupportEmail } from "@/app/lib/email/template/contact-support";
import { sendEmail } from "@/app/lib/email/sendEmail";
import { detectSupportIntent } from "@/app/admin/(protected)/support/message-priority-detector";
import { AdminNotificationService } from "@/app/lib/admin/admin-notification-service";

export async function POST(req: Request) {
  const tenant = await getDefaultTenant();
  const userId = await getLoggedInUserId();

  if (!tenant || !userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!tenant.email) {
    return NextResponse.json(
      { error: "Admin email not configured" },
      { status: 500 },
    );
  }

  try {
    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired" },
        { status: 401 },
      );
    }

    const { name, email, message } = await req.json();

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof message !== "string" ||
      !message.trim()
    ) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 },
      );
    }

    const { priority, tag } = detectSupportIntent(message);

    const contact = await prisma.contact.create({
      data: {
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        priority,
        tag,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    const template = await ContactSupportEmail({
      name: contact.name,
      email: contact.email,
      message: contact.message,
      tenantName: tenant.name,
    });

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    await sendEmail({
      to: tenant.email,
      subject: template.subject,
      html: template.html,
      category: "support",
    });

    await AdminNotificationService.notify({
      type: "NEW_SUPPORT_TICKET",
      title: "ðŸ’¬ New Support Message",
      message: `${contact.name} sent a new support message.`,
      link: "/admin/support",
      metadata: {
        contactId: contact.id,
        customerId: user?.id ?? null,
        customerName: contact.name,
        customerEmail: contact.email,
        priority: contact.priority,
        tag: contact.tag,
      },
    });

    return NextResponse.json({ success: true, contact });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
