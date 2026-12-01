type RefundInput = {
  amount: number;
  reference: string;
  refundReference?: string;
  provider: "PAYSTACK" | "FLUTTERWAVE";
  flutterwaveTransactionId?: string | null;
};

export type RefundPaymentResult = {
  success: boolean;
  provider: string;
  reference?: string;
  status?: string;
  uncertain?: boolean;
};

/* ==================================================
   MAIN REFUND DISPATCHER
================================================== */

export async function refundPayment({
  amount,
  reference,
  refundReference,
  provider,
  flutterwaveTransactionId,
}: RefundInput): Promise<RefundPaymentResult> {
  /*
   * Always convert the amount to a real number.
   *
   * This protects us from Prisma Decimal values being
   * passed through to JSON.stringify().
   */
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    console.error("INVALID REFUND AMOUNT:", {
      amount,
      numericAmount,
      reference,
      provider,
    });

    return {
      success: false,
      provider: String(provider).toLowerCase(),
    };
  }

  /*
   * Flutterwave v3 expects an integer amount.
   */
  /*
   * Paystack accepts amounts with up to two decimal places.
   * Flutterwave v3 expects an integer amount.
   */
  if (
    (provider === "PAYSTACK" &&
      Math.round(numericAmount * 100) / 100 !== numericAmount) ||
    (provider === "FLUTTERWAVE" && !Number.isInteger(numericAmount))
  ) {
    console.error("INVALID REFUND AMOUNT PRECISION:", {
      amount,
      numericAmount,
      reference,
      provider,
    });

    return {
      success: false,
      provider: String(provider).toLowerCase(),
    };
  }

  if (provider === "PAYSTACK") {
    if (!refundReference) {
      console.error("Missing RAYNTA refund reference.");
      return {
        success: false,
        provider: "paystack",
      };
    }

    return refundPaystack(numericAmount, reference, refundReference);
  }

  if (provider === "FLUTTERWAVE") {
    if (!flutterwaveTransactionId) {
      console.error(
        "Missing Flutterwave transaction ID for refund:",
        reference,
      );

      return {
        success: false,
        provider: "flutterwave",
      };
    }

    return refundFlutterwave(numericAmount, String(flutterwaveTransactionId));
  }

  return {
    success: false,
    provider: String(provider),
  };
}

/* ==================================================
   PAYSTACK
================================================== */

async function refundPaystack(
  amount: number,
  reference: string,
  refundReference: string,
): Promise<RefundPaymentResult> {
  try {
    const res = await fetch("https://api.paystack.co/refund", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        transaction: reference,
        amount: amount * 100,
        reference: refundReference,
      }),
    });

    const rawResponse = await res.text();

    let data: any;

    try {
      data = JSON.parse(rawResponse);
    } catch {
      console.error("PAYSTACK REFUND INVALID RESPONSE:", {
        statusCode: res.status,
        response: rawResponse,
      });

      return {
        success: false,
        provider: "paystack",
        uncertain: true,
      };
    }

    console.log("PAYSTACK REFUND RESPONSE:", {
      statusCode: res.status,
      response: data,
    });

    /*
     * Paystack explicitly rejected the refund.
     */
    if (!res.ok || data?.status !== true) {
      console.error("PAYSTACK REFUND REJECTED:", {
        statusCode: res.status,
        response: data,
      });

      const uncertain = res.status === 408 || res.status >= 500;

      return {
        success: false,
        provider: "paystack",
        status: uncertain ? undefined : "failed",
        uncertain,
      };
    }

    /*
     * Paystack accepted the refund.
     *
     * The refund ID is data.data.id.
     * The refund status is data.data.status.
     *
     * Do not confuse the original transaction
     * reference with the refund ID.
     */
    const returnedReference = data?.data?.reference;
    const refundStatus = String(data?.data?.status ?? "pending").toLowerCase();

    return {
      success: true,
      provider: "paystack",
      reference:
        returnedReference != null ? String(returnedReference) : refundReference,
      status: refundStatus,
    };
  } catch (error) {
    console.error("PAYSTACK REFUND REQUEST ERROR:", error);

    /*
     * The request may have reached Paystack even
     * though RAYNTA did not receive the response.
     *
     * Never treat this as a confirmed failure.
     */
    return {
      success: false,
      provider: "paystack",
      uncertain: true,
    };
  }
}

/* ==================================================
   FLUTTERWAVE
================================================== */

async function refundFlutterwave(
  amount: number,
  transactionId: string,
): Promise<RefundPaymentResult> {
  try {
    const url = `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(
      transactionId,
    )}/refund`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ amount }),
    });

    const rawResponse = await res.text();

    console.log("[FLUTTERWAVE REFUND RESPONSE]", {
      httpStatus: res.status,
      rawResponse,
    });

    let data: any;

    try {
      data = JSON.parse(rawResponse);
    } catch {
      // The request may have reached Flutterwave even though
      // the response could not be interpreted.
      return {
        success: false,
        uncertain: res.ok || res.status >= 500,
        provider: "flutterwave",
        status: "UNKNOWN",
      };
    }

    const responseMessage =
      typeof data?.message === "string"
        ? data.message.toLowerCase()
        : typeof data?.data === "string"
          ? data.data.toLowerCase()
          : "";

    // Flutterwave says the transaction was already refunded.
    // Do not assume that this particular refund is completed.
    if (
      responseMessage.includes("already fully refunded") ||
      responseMessage.includes("already refunded")
    ) {
      return {
        success: false,
        uncertain: true,
        provider: "flutterwave",
        status: "UNKNOWN",
      };
    }

    if (res.ok && data?.status === "success") {
      const refundReference =
        data?.data?.id ?? data?.data?.flw_ref ?? data?.data?.reference;

      return {
        success: true,
        provider: "flutterwave",
        reference:
          refundReference != null ? String(refundReference) : undefined,
        status: data?.data?.status ?? "PROCESSING",
      };
    }

    console.error("[FLUTTERWAVE REFUND FAILED]", {
      httpStatus: res.status,
      response: data,
    });

    // A server error may occur after Flutterwave has received
    // the request. Treat it as uncertain.
    if (res.status >= 500) {
      return {
        success: false,
        uncertain: true,
        provider: "flutterwave",
        status: "UNKNOWN",
      };
    }

    // A definite client-side rejection.
    return {
      success: false,
      uncertain: false,
      provider: "flutterwave",
      status: "FAILED",
    };
  } catch (error) {
    console.error("[FLUTTERWAVE REFUND ERROR]", error);

    return {
      success: false,
      uncertain: true,
      provider: "flutterwave",
      status: "UNKNOWN",
    };
  }
}
