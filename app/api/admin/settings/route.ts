import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

const OWNERSHIP_ERROR =
  "You can only modify General Settings belonging to your own demo session.";

function handleAuthError(error: unknown) {
  if (error instanceof Error && error.message === "Unauthorized") {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (error instanceof Error && error.message === "Forbidden") {
    return NextResponse.json(
      { message: "You do not have permission to access these settings." },
      { status: 403 },
    );
  }

  return null;
}

function getSettingsResponse(settings: any) {
  return {
    name: settings.name,
    email: settings.email,
    country: settings.country,
    currency: settings.currency,
    logo: settings.logo,
    primaryColor: settings.primaryColor,
    timezone: settings.timezone,
    heroImage: settings.heroImage,
    heroCTA: settings.heroCTA,
    heroSubtitle: settings.heroSubtitle,
    heroTitle: settings.heroTitle,
    address: settings.businessAddress || "",
  };
}

export async function GET() {
  try {
    const { tenant } = await requireAdminOrOwner();

    if (process.env.DEMO_MODE === "true") {
      const demoVisitorId = await getDemoVisitorId();

      if (!demoVisitorId) {
        return NextResponse.json(
          {
            message: "Your demo session has expired. Please restart the demo.",
          },
          { status: 401 },
        );
      }

      const visitorSettings = await prisma.demoGeneralSettings.findUnique({
        where: {
          tenantId_demoVisitorId: {
            tenantId: tenant.id,
            demoVisitorId,
          },
        },
      });

      return NextResponse.json(getSettingsResponse(visitorSettings || tenant));
    }

    return NextResponse.json(getSettingsResponse(tenant));
  } catch (error) {
    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    console.error("GET SETTINGS ERROR:", error);

    return NextResponse.json(
      { message: "Failed to load settings" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const { tenant } = await requireAdminOrOwner();

    const body = await req.json();

    const {
      name,
      email,
      country,
      currency,
      logo,
      primaryColor,
      timezone,
      address,
      heroTitle,
      heroSubtitle,
      heroCTA,
      heroImage,
    } = body;

    const data = {
      name: name?.trim() ?? "Your Store",
      email: email?.trim() ?? null,
      country: country?.trim() ?? tenant.country,
      currency: currency ?? tenant.currency,
      logo: logo?.trim() ?? null,
      primaryColor: primaryColor?.trim() ?? null,
      timezone: timezone ?? "UTC",
      businessAddress: address?.trim() ?? null,
      heroCTA: heroCTA?.trim() ?? null,
      heroImage: heroImage?.trim() ?? null,
      heroSubtitle: heroSubtitle?.trim() ?? null,
      heroTitle: heroTitle?.trim() ?? null,
    };

    if (process.env.DEMO_MODE === "true") {
      const demoVisitorId = await getDemoVisitorId();

      if (!demoVisitorId) {
        return NextResponse.json(
          {
            message: "Your demo session has expired. Please restart the demo.",
          },
          { status: 401 },
        );
      }

      const updated = await prisma.demoGeneralSettings.upsert({
        where: {
          tenantId_demoVisitorId: {
            tenantId: tenant.id,
            demoVisitorId,
          },
        },
        create: {
          tenantId: tenant.id,
          demoVisitorId,
          ...data,
        },
        update: data,
      });

      return NextResponse.json(getSettingsResponse(updated));
    }

    const updated = await prisma.tenant.update({
      where: {
        id: tenant.id,
      },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    const authResponse = handleAuthError(error);
    if (authResponse) return authResponse;

    console.error("UPDATE SETTINGS ERROR:", error);

    return NextResponse.json(
      { message: "Failed to update settings" },
      { status: 500 },
    );
  }
}
