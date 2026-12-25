import AuthController from "@/modules/auth/auth.controller";
import { prisma } from "@/utils/prisma";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getLoggedInUserId } from "@/lib/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function GET() {
  const userId = await getLoggedInUserId();
  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = await getDemoVisitorId();

  if (demoMode && !demoVisitorId) {
    return NextResponse.json(
      { message: "Demo visitor session is missing or expired" },
      { status: 403 },
    );
  }
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const tenant = await getDefaultTenant();
  if (!tenant) {
    throw new Error("Default tenant not found");
  }
  if (!token) {
    return NextResponse.json(
      { message: "Unauthorized: missing token!" },
      { status: 401 },
    );
  }

  if (!userId) {
    return NextResponse.json({ message: "Unauthorized!" }, { status: 401 });
  }

  const order = await prisma.order.findMany({
    where: {
      userId,
      tenantId: tenant.id,
      ...(demoMode ? { demoVisitorId } : {}),
    },
    include: { items: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(order);
}
