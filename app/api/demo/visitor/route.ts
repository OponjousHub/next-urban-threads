import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/utils/prisma";

export const runtime = "nodejs";

const COOKIE_NAME = "raynta_demo_visitor";
// const VISITOR_LIFETIME_MS = 24 * 60 * 60 * 1000;
const VISITOR_LIFETIME_MS = 30 * 60 * 1000;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(req: NextRequest) {
  if (process.env.DEMO_MODE !== "true") {
    return NextResponse.json({ demoActive: false });
  }

  try {
    const now = new Date();
    const existingToken = req.cookies.get(COOKIE_NAME)?.value;

    if (existingToken) {
      const tokenHash = hashToken(existingToken);

      const visitor = await prisma.demoVisitor.findUnique({
        where: { tokenHash },
      });

      if (visitor && visitor.expiresAt > now) {
        await prisma.demoVisitor.update({
          where: { id: visitor.id },
          data: { lastSeenAt: now },
        });

        return NextResponse.json({
          success: true,
          demoActive: true,
        });
      }
    }

    // Generate a new visitor identity.
    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);

    const expiresAt = new Date(now.getTime() + VISITOR_LIFETIME_MS);

    await prisma.demoVisitor.create({
      data: {
        tokenHash,
        createdAt: now,
        lastSeenAt: now,
        expiresAt,
      },
    });

    const response = NextResponse.json({
      success: true,
      demoActive: true,
    });

    response.cookies.set({
      name: COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });

    return response;
  } catch (error) {
    console.error("Demo visitor initialization failed:", error);

    return NextResponse.json(
      { message: "Unable to initialize demo visitor" },
      { status: 500 },
    );
  }
}
