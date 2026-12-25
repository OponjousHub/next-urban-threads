import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getLoggedInUserId } from "@/lib/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { NextResponse } from "next/server";

export async function GET() {
  const userId = await getLoggedInUserId();
  const tenant = await getDefaultTenant();

  if (!userId) {
    return NextResponse.json(
      { message: "Unauthorized: invalid token" },
      { status: 401 },
    );
  }

  if (!tenant) {
    return NextResponse.json(
      { message: "Default tenant not found" },
      { status: 404 },
    );
  }

  try {
    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 },
      );
    }

    const products = await prisma.product.findMany({
      where: {
        tenantId: tenant.id,
        deletedAt: null,
      },
      include: {
        variants: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ products });
  } catch (error) {
    console.error("FETCH PRODUCTS ERROR:", error);

    return NextResponse.json(
      { message: "Failed to fetch products" },
      { status: 500 },
    );
  }
}
