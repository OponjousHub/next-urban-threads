import { prisma } from "@/utils/prisma";
import { OrderStatus } from "@prisma/client";

export async function getRecentOrders(
  tenantId: string,
  demoVisitorId?: string | null,
) {
  return prisma.order.findMany({
    where: {
      status: {
        in: [
          OrderStatus.SHIPPED,
          OrderStatus.DELIVERED,
          OrderStatus.CANCELLED,
          OrderStatus.PENDING,
          OrderStatus.PROCESSING,
        ],
      },
      tenantId,
      ...(demoVisitorId
        ? {
            OR: [{ demoVisitorId: null }, { demoVisitorId }],
          }
        : {}),
    },
    select: {
      userId: true,
      id: true,
      totalAmount: true,
      createdAt: true,
      user: {
        select: { name: true, email: true },
      },
    },
  });
}
