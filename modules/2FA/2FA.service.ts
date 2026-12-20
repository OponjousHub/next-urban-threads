import { getLoggedInUserId } from "@/lib/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import TwoFARepository from "./2FA.repository";
import CryptoJS from "crypto-js";
import speakeasy from "speakeasy";
import { generateRecoveryCodes, hashCode } from "@/app/lib/recoveryCode";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

class TwoFAService {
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

    const user = await TwoFARepository.findUserFor2FA(
      userId,
      tenant.id,
      demoVisitorId,
    );

    if (!user?.twoFactorTempSecret) {
      throw new Error("No 2FA setup in progress");
    }

    if (
      !user.twoFactorTempSecretExpiresAt ||
      user.twoFactorTempSecretExpiresAt < new Date()
    ) {
      throw new Error("2FA setup expired");
    }

    const bytes = CryptoJS.AES.decrypt(
      user.twoFactorTempSecret,
      process.env.TWO_FACTOR_SECRET!,
    );

    const tempSecret = bytes.toString(CryptoJS.enc.Utf8).trim();

    if (!tempSecret) {
      throw new Error("Invalid temporary 2FA secret");
    }

    const verified = speakeasy.totp.verify({
      secret: tempSecret,
      encoding: "base32",
      token,
      window: 2,
    });

    if (!verified) {
      throw new Error("Invalid code");
    }

    const reactivated = user.status === "DEACTIVATED";

    const recoveryCodes = generateRecoveryCodes(10);
    const hashedCodes = recoveryCodes.map((code) => hashCode(code));

    const result = await TwoFARepository.completeSetup(
      userId,
      tenant.id,
      demoVisitorId,
      hashedCodes,
      user.twoFactorTempSecret,
    );

    if (result.count !== 1) {
      throw new Error("Unable to complete 2FA setup");
    }

    return {
      res: result,
      recoveryCodes,
      reactivated,
    };
  }
}

export default TwoFAService;
