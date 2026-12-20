import { NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export async function POST(req: Request) {
  try {
    const tenant = await getDefaultTenant();

    if (!tenant) {
      return NextResponse.json(
        { message: "Default tenant not found" },
        { status: 404 },
      );
    }

    const body = await req.json();
    const sessionKey = body?.sessionKey;

    if (!sessionKey || typeof sessionKey !== "string") {
      return NextResponse.json(
        { message: "sessionKey is required" },
        { status: 400 },
      );
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = await getDemoVisitorId();

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Demo visitor session is missing or expired" },
        { status: 403 },
      );
    }

    const normalizedSessionKey = sessionKey.trim();

    if (!normalizedSessionKey) {
      return NextResponse.json(
        { message: "sessionKey is required" },
        { status: 400 },
      );
    }

    const scopedSessionKey =
      demoMode && demoVisitorId
        ? `${demoVisitorId}:${normalizedSessionKey}`
        : normalizedSessionKey;

    const existingSession = await prisma.storefrontSession.findUnique({
      where: {
        tenantId_sessionKey: {
          tenantId: tenant.id,
          sessionKey: scopedSessionKey,
        },
      },
    });

    if (existingSession) {
      const updatedSession = await prisma.storefrontSession.update({
        where: { id: existingSession.id },
        data: { lastSeenAt: new Date() },
      });

      return NextResponse.json({
        success: true,
        sessionId: updatedSession.id,
        existing: true,
      });
    }

    const session = await prisma.storefrontSession.create({
      data: {
        sessionKey: scopedSessionKey,
        tenantId: tenant.id,
        ...(demoMode && demoVisitorId ? { demoVisitorId } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      sessionId: session.id,
      existing: false,
    });
  } catch (error) {
    console.error("Storefront session tracking failed:", error);

    return NextResponse.json(
      { message: "Failed to track storefront session" },
      { status: 500 },
    );
  }
}
