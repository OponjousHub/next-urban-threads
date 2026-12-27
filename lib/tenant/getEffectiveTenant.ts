import "server-only";

import { prisma } from "@/utils/prisma";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function getEffectiveTenant<T extends { id: string }>(
  tenant: T,
): Promise<T> {
  if (process.env.DEMO_MODE !== "true") {
    return tenant;
  }

  const demoVisitorId = await getDemoVisitorId();

  if (!demoVisitorId) {
    return tenant;
  }

  const settings = await prisma.demoGeneralSettings.findUnique({
    where: {
      tenantId_demoVisitorId: {
        tenantId: tenant.id,
        demoVisitorId,
      },
    },
  });

  if (!settings) {
    return tenant;
  }

  return {
    ...tenant,
    name: settings.name,
    email: settings.email,
    country: settings.country,
    currency: settings.currency,
    logo: settings.logo,
    primaryColor: settings.primaryColor,
    timezone: settings.timezone,
    businessAddress: settings.businessAddress,
    heroTitle: settings.heroTitle,
    heroSubtitle: settings.heroSubtitle,
    heroCTA: settings.heroCTA,
    heroImage: settings.heroImage,
  } as T;
}
