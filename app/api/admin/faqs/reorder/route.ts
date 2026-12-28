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
    return NextResponse.json(
      { message: "Your demo session has expired. Please restart the demo." },
      { status: 401 },
    );
  }

  const { items } = await req.json();

  if (!Array.isArray(items)) {
    return NextResponse.json({ error: "Invalid items" }, { status: 400 });
  }

  const ids = items.map((item: any) => item.id);

  if (new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: "Duplicate FAQ IDs" }, { status: 400 });
  }

  const faqs = await prisma.fAQ.findMany({
    where: {
      id: { in: ids },
      tenantId: tenant.id,
    },
    select: {
      id: true,
      demoVisitorId: true,
    },
  });

  if (faqs.length !== ids.length) {
    return NextResponse.json(
      { message: "One or more FAQs could not be found. Refresh the page." },
      { status: 404 },
    );
  }

  if (demoMode) {
    const unauthorizedFaq = faqs.find(
      (faq) => faq.demoVisitorId !== demoVisitorId,
    );

    if (unauthorizedFaq) {
      return NextResponse.json(
        {
          message:
            unauthorizedFaq.demoVisitorId === null
              ? "Shared demo FAQs cannot be reordered."
              : "You can only reorder FAQs created in your own demo session.",
        },
        { status: 403 },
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
