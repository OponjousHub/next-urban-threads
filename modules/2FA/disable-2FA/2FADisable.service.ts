import { getLoggedInUserId } from "@/lib/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import DisableTwoFARepository from "./2FADisable.repository";
import speakeasy from "speakeasy";
import { decrypt2FASecret } from "@/lib/decrypt";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

class DisableTwoFAService {
  static async verify(token: string) {
    const tenant = await getDefaultTenant();
    const userId = await getLoggedInUserId();

    if (!userId) {
      throw new Error("Unauthorized");
    }

    if (!tenant) {
      throw new Error("Default tenant not found");
    }

    const demoMode = process.env.DEMO_MODE === "true";
    const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

    if (demoMode && !demoVisitorId) {
      throw new Error("Demo session could not be verified");
    }

    const user = await DisableTwoFARepository.findUserForDisable2FA(
      userId,
      tenant.id,
      demoMode ? demoVisitorId : null,
    );

    if (!user?.twoFactorSecret) {
      throw new Error("2FA not enabled");
    }

    const decryptedSecret = decrypt2FASecret(user.twoFactorSecret);

    if (!decryptedSecret || !/^[A-Z2-7]+=*$/.test(decryptedSecret)) {
      throw new Error("Invalid 2FA secret");
    }

    if (!user.twoFactorEnabled) {
      throw new Error("2FA already disabled");
    }

    const verified = speakeasy.totp.verify({
      secret: decryptedSecret,
      encoding: "base32",
      token,
      window: 2,
    });

    if (!verified) {
      throw new Error("Invalid code");
    }

    return await DisableTwoFARepository.update(
      userId,
      tenant.id,
      demoMode ? demoVisitorId : null,
    );
  }
}

export default DisableTwoFAService;
