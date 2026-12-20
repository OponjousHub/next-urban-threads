import speakeasy from "speakeasy";
import QRCode from "qrcode";
import { prisma } from "@/utils/prisma";
import CryptoJS from "crypto-js";
import { getLoggedInUserId } from "@/lib/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const tenant = await getDefaultTenant();
    const userId = await getLoggedInUserId();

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

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      return NextResponse.json(
        { message: "Demo session could not be verified" },
        { status: 401 },
      );
    }

    const userWhere = {
      id: userId,
      tenantId: tenant.id,
      isDeleted: false,
      ...(demoMode ? { demoVisitorId } : {}),
    };

    const user = await prisma.user.findFirst({
      where: userWhere,
      select: {
        id: true,
        twoFactorEnabled: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { message: "User not found or access denied" },
        { status: 403 },
      );
    }

    if (user.twoFactorEnabled) {
      return NextResponse.json(
        { message: "Two-factor authentication is already enabled" },
        { status: 409 },
      );
    }

    const secret = speakeasy.generateSecret({
      length: 20,
      name: tenant.name,
    });

    const encryptedTempSecret = CryptoJS.AES.encrypt(
      secret.base32,
      process.env.TWO_FACTOR_SECRET!,
    ).toString();

    const updateResult = await prisma.user.updateMany({
      where: userWhere,
      data: {
        twoFactorTempSecret: encryptedTempSecret,
        twoFactorTempSecretExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    if (updateResult.count !== 1) {
      return NextResponse.json(
        { message: "Unable to initialize 2FA setup" },
        { status: 403 },
      );
    }

    const qrCode = await QRCode.toDataURL(secret.otpauth_url!);

    return NextResponse.json({ qrCode }, { status: 200 });
  } catch (error) {
    console.error("2FA setup failed:", error);

    return NextResponse.json(
      { message: "Unable to initialize 2FA setup" },
      { status: 500 },
    );
  }
}
