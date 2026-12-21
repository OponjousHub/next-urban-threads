import HeaderClient from "./headerClient";
import { getOptionalAuthPayload } from "@/lib/server/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { prisma } from "@/utils/prisma";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export default async function Header() {
  const tenant = await getDefaultTenant();

  const isDemoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = isDemoMode ? await getDemoVisitorId() : null;

  const existingDemoOwner =
    demoVisitorId && isDemoMode
      ? await prisma.user.findFirst({
          where: {
            tenantId: tenant.id,
            demoVisitorId,
            role: "OWNER",
            isDeleted: false,
          },
          select: { id: true },
        })
      : null;

  const showDemoAdminLink = isDemoMode && !existingDemoOwner;

  if (!tenant) {
    throw new Error("Tenant not found");
  }

  const { role } = await getOptionalAuthPayload();

  const categories = await prisma.category.findMany({
    where: {
      tenantId: tenant.id,
    },
    orderBy: {
      name: "asc",
    },
  });

  return (
    <HeaderClient
      role={role}
      tenantName={tenant.name}
      categories={categories}
      showDemoAdminLink={showDemoAdminLink}
    />
  );
}
