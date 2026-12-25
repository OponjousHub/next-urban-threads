import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const tenant = await getDefaultTenant();
  if (!tenant) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { items } = await req.json();

  if (!Array.isArray(items)) {
    return NextResponse.json({ error: "Invalid items" }, { status: 400 });
  }

  if (demoMode) {
    const ids = items.map((item: any) => item.id);

    if (new Set(ids).size !== ids.length) {
      return NextResponse.json({ error: "Duplicate FAQ IDs" }, { status: 400 });
    }

    const ownedFaqs = await prisma.fAQ.findMany({
      where: {
        id: { in: ids },
        tenantId: tenant.id,
        demoVisitorId: demoVisitorId!,
      },
      select: { id: true },
    });

    if (ownedFaqs.length !== ids.length) {
      return NextResponse.json(
        { error: "One or more FAQs cannot be reordered" },
        { status: 404 },
      );
    }
  }

  await prisma.$transaction(
    items.map((item: any) =>
      prisma.fAQ.updateMany({
        where: {
          id: item.id,
          tenantId: tenant.id,
          ...(demoMode ? { demoVisitorId } : {}),
        },
        data: { order: item.order },
      }),
    ),
  );

  return NextResponse.json({ success: true });
}