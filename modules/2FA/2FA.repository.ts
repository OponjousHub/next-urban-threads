import { prisma } from "@/utils/prisma";

class TwoFARepository {
  static async findUserFor2FA(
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

  static async completeSetup(
    userId: string,
    tenantId: string,
    demoVisitorId: string | null,
    hashedCodes: string[],
    encryptedSecret: string,
  ) {
    return await prisma.user.updateMany({
      where: {
        id: userId,
        tenantId,
        isDeleted: false,
        ...(process.env.DEMO_MODE === "true" ? { demoVisitorId } : {}),
      },
      data: {
        twoFactorEnabled: true,
        twoFactorSecret: encryptedSecret,
        twoFactorTempSecret: null,
        twoFactorTempSecretExpiresAt: null,
        recoveryCodes: hashedCodes,
        status: "ACTIVE",
      },
    });
  }
}

export default TwoFARepository;
