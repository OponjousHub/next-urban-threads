import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function GET(req: Request) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { error: "Demo session expired. Please restart the demo." },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || "";

    if (!query) {
      return NextResponse.json({
        orders: [],
        customers: [],
      });
    }

    const [orders, customers] = await Promise.all([
      prisma.order.findMany({
        where: {
          tenantId: tenant.id,
          ...(demoMode ? { demoVisitorId } : {}),
          OR: [
            { id: { contains: query, mode: "insensitive" } },
            {
              user: {
                name: { contains: query, mode: "insensitive" },
              },
            },
            {
              user: {
                email: { contains: query, mode: "insensitive" },
              },
            },
          ],
        },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          totalAmount: true,
          createdAt: true,
          user: {
            select: { name: true, email: true },
          },
        },
      }),

      prisma.user.findMany({
        where: {
          tenantId: tenant.id,
          role: "USER",
          AND: [
            ...(demoMode
              ? [
                  {
                    OR: [{ demoVisitorId: null }, { demoVisitorId }],
                  },
                ]
              : []),
            {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { email: { contains: query, mode: "insensitive" } },
              ],
            },
          ],
        },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
        },
      }),
    ]);

    return NextResponse.json({
      orders,
      customers,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed";

    if (message === "Unauthorized" || message === "Forbidden") {
      return NextResponse.json(
        { error: message },
        { status: message === "Forbidden" ? 403 : 401 },
      );
    }

    console.error("ADMIN SEARCH ERROR:", error);

    return NextResponse.json(
      { error: "Failed to search records" },
      { status: 500 },
    );
  }
}
