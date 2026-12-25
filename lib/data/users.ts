import { prisma } from "@/utils/prisma";

export async function getRecentUsers(
  tenantId: string,
  demoVisitorId?: string | null,
) {
  return prisma.user.findMany({
    where: {
      tenantId,
      role: "USER",
      ...(demoVisitorId
        ? {
            OR: [{ demoVisitorId: null }, { demoVisitorId }],
          }
        : {}),
    },
    take: 3,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      createdAt: true,
    },
  });
}
