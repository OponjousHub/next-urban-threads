import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { NextResponse } from "next/server";
import { ContactStatus } from "@prisma/client";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function POST(req: Request) {
  try {
    const { tenant: authenticatedTenant } = await requireAdminOrOwner();
    const tenant = await getDefaultTenant();

    if (!tenant || tenant.id !== authenticatedTenant.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired" },
        { status: 401 },
      );
    }

    const { id, status } = await req.json();

    if (!id || !status) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const contact = await prisma.contact.findFirst({
      where: {
        id,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
    });

    if (!contact) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const updateData =
      status === "HIGH_PRIORITY"
        ? { priority: "HIGH" as const }
        : { status: status as ContactStatus };

    const updated = await prisma.contact.update({
      where: { id: contact.id },
      data: updateData,
    });

    return NextResponse.json({ success: true, updated });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to update contact" },
      { status: 500 },
    );
  }
}
