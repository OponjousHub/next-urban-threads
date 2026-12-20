import { prisma } from "@/utils/prisma";

class DisableTwoFARepository {
  static async findUserForDisable2FA(
    userId: string,
    tenantId: string,
    demoVisitorId: string | null,
  ) {
    return await prisma.user.findFirst({
      where: {
        id: userId,
        tenantId,
        isDeleted: false,
        ...(process.env.DEMO_MODE === "true" ? { demoVisitorId } : {}),
      },
    });
  }

  static async update(
    userId: string,
    tenantId: string,
    demoVisitorId: string | null,
  ) {
    return await prisma.user.updateMany({
      where: {
        id: userId,
        tenantId,
        isDeleted: false,
        ...(process.env.DEMO_MODE === "true" ? { demoVisitorId } : {}),
      },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorTempSecret: null,
        twoFactorTempSecretExpiresAt: null,
        recoveryCodes: [],
      },
    });
  }
}

export default DisableTwoFARepository;
