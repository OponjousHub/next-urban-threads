import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/utils/prisma";
import { Prisma, currencyEnum } from "@prisma/client";
import crypto from "crypto";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { detectCountryFromHeaders } from "@/app/lib/payments/geo";
import { resolvePaymentConfig } from "@/app/lib/payments/payment";
import { getPaymentProvider } from "@/app/lib/payments/factory";
import { getLoggedInUserId } from "@/lib/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";

import InventoryService from "@/lib/inventory/inventory.service";
import { AdminNotificationService } from "@/app/lib/admin/admin-notification-service";
import { getExchangeRate, convertCurrency } from "@/app/lib/currency/fx";
import {
  getCouponCartLines,
  validateCouponForCart,
  applyCouponDiscountToLines,
} from "@/app/lib/coupons/coupon-service";

export async function POST(req: NextRequest) {
  try {
    const tenant = await getDefaultTenant();

    if (!tenant) {
      return NextResponse.json(
        { message: "Default tenant not found" },
        { status: 404 },
      );
    }

    // ---------------------------------------------------------
    // 1. Authentication
    // ---------------------------------------------------------

    const userId = await getLoggedInUserId();

    if (!userId) {
      return NextResponse.json(
        { message: "Unauthorized: invalid token" },
        { status: 401 },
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

    if (demoMode) {
      const customerAccess = await prisma.user.findFirst({
        where: {
          id: userId,
          tenantId: tenant.id,
          OR: [{ demoVisitorId: null }, { demoVisitorId }],
        },
        select: { id: true },
      });

      if (!customerAccess) {
        return NextResponse.json(
          {
            message: "Customer account is not available in this demo session.",
          },
          { status: 403 },
        );
      }
    }

    // ---------------------------------------------------------
    // 2. Request body
    // ---------------------------------------------------------

    const {
      sessionKey,
      items,
      shippingAddress,
      addressId,
      paymentMethod,
      email,
      saveAddress,
      couponIds,
      shippingMethodId,
    } = await req.json();

    if (!items || items.length === 0) {
      return NextResponse.json({ message: "Cart is empty" }, { status: 400 });
    }

    if (!shippingMethodId) {
      return NextResponse.json(
        {
          message: "No shipping method is available for the selected address.",
        },
        { status: 400 },
      );
    }

    // ---------------------------------------------------------
    // 3. Storefront session
    // ---------------------------------------------------------
    //
    // A storefront session is optional for backward compatibility.
    // When available, it must belong to the current tenant.
    // ---------------------------------------------------------

    let storefrontSessionId: string | null = null;

    if (typeof sessionKey === "string" && sessionKey.trim()) {
      const normalizedSessionKey = sessionKey.trim();

      const demoMode = process.env.DEMO_MODE === "true";
      const demoVisitorId = await getDemoVisitorId();

      if (demoMode && !demoVisitorId) {
        return NextResponse.json(
          { message: "Demo visitor session is missing or expired" },
          { status: 403 },
        );
      }

      const scopedSessionKey =
        demoMode && demoVisitorId
          ? `${demoVisitorId}:${normalizedSessionKey}`
          : normalizedSessionKey;

      const storefrontSession = await prisma.storefrontSession.upsert({
        where: {
          tenantId_sessionKey: {
            tenantId: tenant.id,
            sessionKey: scopedSessionKey,
          },
        },

        update: {
          lastSeenAt: new Date(),
        },

        create: {
          tenantId: tenant.id,
          sessionKey: scopedSessionKey,
          lastSeenAt: new Date(),
          ...(demoMode && demoVisitorId ? { demoVisitorId } : {}),
        },

        select: {
          id: true,
        },
      });

      storefrontSessionId = storefrontSession.id;
    }

    // ---------------------------------------------------------
    // 3. Resolve shipping address
    // ---------------------------------------------------------

    let shippingAddressId: string;

    let resolvedShippingAddress: {
      country: string;
      state: string | null;
      city: string;
    };

    if (addressId) {
      const userAddress = await prisma.address.findFirst({
        where: {
          id: addressId,
          userId,
          tenantId: tenant.id,
          ...(demoMode
            ? { OR: [{ demoVisitorId: null }, { demoVisitorId }] }
            : {}),
        },
        select: {
          id: true,
          country: true,
          state: true,
          city: true,
        },
      });

      if (!userAddress) {
        return NextResponse.json(
          { message: "Address not found" },
          { status: 400 },
        );
      }

      shippingAddressId = userAddress.id;

      resolvedShippingAddress = {
        country: userAddress.country,
        state: userAddress.state,
        city: userAddress.city,
      };
    } else {
      if (!shippingAddress) {
        return NextResponse.json(
          { message: "Shipping address required" },
          { status: 400 },
        );
      }

      if (
        !shippingAddress.country ||
        !shippingAddress.state ||
        !shippingAddress.city
      ) {
        return NextResponse.json(
          {
            message: "Country, state and city are required for shipping.",
          },
          { status: 400 },
        );
      }

      resolvedShippingAddress = {
        country: shippingAddress.country,
        state: shippingAddress.state,
        city: shippingAddress.city,
      };

      if (saveAddress) {
        const { email: _email, ...addressData } = shippingAddress;

        const newAddress = await prisma.address.create({
          data: {
            ...addressData,
            userId,
            tenantId: tenant.id,
            ...(demoMode && demoVisitorId ? { demoVisitorId } : {}),
            isDefault: false,
          },
        });

        shippingAddressId = newAddress.id;
      } else {
        // Temporary checkout address
        const { email: _email, ...addressData } = shippingAddress;

        const tempAddress = await prisma.address.create({
          data: {
            ...addressData,
            userId,
            tenantId: tenant.id,
            ...(demoMode && demoVisitorId ? { demoVisitorId } : {}),
            isTemporary: true,
          },
        });

        shippingAddressId = tempAddress.id;
      }
    }

    // ---------------------------------------------------------
    // 4. Fetch products
    // ---------------------------------------------------------

    const productIds = items.map((item: any) => item.productId).filter(Boolean);

    const products = await prisma.product.findMany({
      where: {
        id: {
          in: productIds,
        },
        tenantId: tenant.id,
      },
      include: {
        variants: true,
      },
    });

    if (products.length !== productIds.length) {
      return NextResponse.json(
        { message: "One or more products could not be found." },
        { status: 400 },
      );
    }

    // ---------------------------------------------------------
    // 5. Calculate merchandise subtotal
    // ---------------------------------------------------------

    // ---------------------------------------------------------
    // 5. Calculate merchandise subtotal
    // ---------------------------------------------------------

    let merchandiseSubtotal = new Prisma.Decimal(0);

    for (const item of items) {
      const product = products.find((product) => product.id === item.productId);

      if (!product) {
        return NextResponse.json(
          { message: "Product not found" },
          { status: 400 },
        );
      }

      // -------------------------------------------------------
      // Resolve selected variant
      // -------------------------------------------------------

      let variant = null;

      if (item.variantId) {
        variant = product.variants.find(
          (variant) => variant.id === item.variantId,
        );

        // A variant was supplied but does not belong to this product.
        if (!variant) {
          return NextResponse.json(
            {
              message: `Selected variant for ${product.name} is no longer available.`,
            },
            { status: 400 },
          );
        }
      }

      // -------------------------------------------------------
      // Resolve the actual selling price
      //
      // Variant price takes priority over product base price.
      // -------------------------------------------------------

      const unitPrice = new Prisma.Decimal(variant?.price ?? product.price);
      // -------------------------------------------------------
      // Inventory validation
      // -------------------------------------------------------

      if (variant) {
        if (item.quantity > variant.stock) {
          return NextResponse.json(
            {
              message: `${product.name} only has ${variant.stock} left`,
            },
            { status: 400 },
          );
        }
      } else {
        if (item.quantity > product.stock) {
          return NextResponse.json(
            {
              message: `${product.name} only has ${product.stock} left`,
            },
            { status: 400 },
          );
        }
      }

      // -------------------------------------------------------
      // Add the ACTUAL selling price to subtotal
      // -------------------------------------------------------

      merchandiseSubtotal = merchandiseSubtotal.plus(
        unitPrice.mul(item.quantity),
      );
    }
    // ---------------------------------------------------------
    // 6. Find the customer's shipping zone
    // ---------------------------------------------------------
    //
    // IMPORTANT:
    // ShippingZone.country uses ISO country codes such as:
    // NG, US, GB, etc.
    //
    // ShippingZone.states contains state names.
    // ---------------------------------------------------------

    const shippingZone = await prisma.shippingZone.findFirst({
      where: {
        tenantId: tenant.id,
        active: true,
        country: resolvedShippingAddress.country,
        states: {
          has: resolvedShippingAddress.state || "",
        },
      },
    });

    if (!shippingZone) {
      return NextResponse.json(
        {
          message: "Sorry, we don't currently ship to the selected address.",
        },
        { status: 400 },
      );
    }

    // ---------------------------------------------------------
    // 7. Validate the selected shipping method
    // ---------------------------------------------------------
    //
    // The method MUST belong to the shipping zone that matches
    // the customer's address.
    // ---------------------------------------------------------

    const shippingMethod = await prisma.shippingMethod.findFirst({
      where: {
        id: shippingMethodId,
        tenantId: tenant.id,
        zoneId: shippingZone.id,
        active: true,
      },
    });

    if (!shippingMethod) {
      return NextResponse.json(
        {
          message:
            "The selected shipping method is not available for this address.",
        },
        { status: 400 },
      );
    }

    // ---------------------------------------------------------
    // 8. Find an applicable shipping rate
    // ---------------------------------------------------------
    //
    // We DO NOT trust the shipping price sent by the browser.
    // The server determines the rate itself.
    // ---------------------------------------------------------

    const shippingRates = await prisma.shippingRate.findMany({
      where: {
        tenantId: tenant.id,
        zoneId: shippingZone.id,
        methodId: shippingMethod.id,
        active: true,
      },
      orderBy: [
        {
          priority: "asc",
        },
        {
          amount: "asc",
        },
      ],
    });

    const applicableRates = shippingRates.filter((rate) => {
      const subtotal = merchandiseSubtotal.toNumber();

      const minOrderValid =
        rate.minOrderAmount == null || subtotal >= Number(rate.minOrderAmount);

      const maxOrderValid =
        rate.maxOrderAmount == null || subtotal <= Number(rate.maxOrderAmount);

      return minOrderValid && maxOrderValid;
    });

    const shippingRate = applicableRates[0];

    if (!shippingRate) {
      return NextResponse.json(
        {
          message:
            "Sorry, there is no shipping rate available for the selected address and order.",
        },
        { status: 400 },
      );
    }

    const shippingCost = new Prisma.Decimal(shippingRate.amount);

    // ---------------------------------------------------------
    // 9. Coupons
    // ---------------------------------------------------------

    const normalizedCouponIds = Array.isArray(couponIds)
      ? couponIds.filter((id: unknown): id is string => typeof id === "string")
      : [];

    const uniqueCouponIds = [...new Set(normalizedCouponIds)];

    if (uniqueCouponIds.length !== normalizedCouponIds.length) {
      return NextResponse.json(
        {
          message: "A coupon cannot be applied more than once.",
        },
        { status: 400 },
      );
    }

    let discountAmount = new Prisma.Decimal(0);

    const couponCalculations: {
      couponId: string;
      code: string;
      type: "PERCENTAGE" | "FIXED";
      value: number;
      discountAmount: Prisma.Decimal;
    }[] = [];

    if (uniqueCouponIds.length > 0) {
      const couponRecords = await prisma.coupon.findMany({
        where: {
          id: {
            in: uniqueCouponIds,
          },
          tenantId: tenant.id,
          ...(demoMode
            ? {
                OR: [{ demoVisitorId: null }, { demoVisitorId }],
              }
            : {}),
        },
      });

      const couponMap = new Map(
        couponRecords.map((coupon) => [coupon.id, coupon]),
      );

      if (couponRecords.length !== uniqueCouponIds.length) {
        return NextResponse.json(
          {
            message: "One or more selected coupons are no longer available.",
          },
          { status: 400 },
        );
      }

      const couponLines = await getCouponCartLines(
        tenant.id,
        items.map((item: any) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
        })),
      );

      let workingLines = couponLines.map((line) => ({
        ...line,
        remaining: line.remaining,
      }));

      for (const couponId of uniqueCouponIds) {
        const coupon = couponMap.get(couponId);

        if (!coupon) {
          return NextResponse.json(
            {
              message: "One or more selected coupons are invalid.",
            },
            { status: 400 },
          );
        }

        const calculation = validateCouponForCart(coupon, workingLines);

        couponCalculations.push(calculation);

        discountAmount = discountAmount.plus(calculation.discountAmount);

        applyCouponDiscountToLines(workingLines, calculation.discountAmount);
      }
    }
    // ---------------------------------------------------------
    // 10. Final server-side total
    // ---------------------------------------------------------
    //
    // Shipping is added ONCE per order.
    // Discount applies to merchandise subtotal.
    // ---------------------------------------------------------

    const discountedSubtotal = merchandiseSubtotal.minus(discountAmount);

    const totalAmount = discountedSubtotal.plus(shippingCost);

    // ---------------------------------------------------------
    // 11. Email validation
    // ---------------------------------------------------------

    if (!email) {
      return NextResponse.json(
        { message: "Email is required" },
        { status: 400 },
      );
    }

    // ---------------------------------------------------------
    // 12. Payment configuration
    // ---------------------------------------------------------

    const country = await detectCountryFromHeaders();

    const paymentConfig = resolvePaymentConfig(country);

    const providerKey = paymentConfig.provider;
    const checkoutCurrency = paymentConfig.currency;

    // Validate that the checkout currency is supported by
    // the selected payment provider.
    const supportedCurrencies = {
      PAYSTACK: ["NGN"],
      FLUTTERWAVE: ["KES", "GHS", "ZAR", "USD"],
    } as const;

    const supported = supportedCurrencies[
      providerKey as keyof typeof supportedCurrencies
    ] as readonly string[] | undefined;

    if (!supported?.includes(checkoutCurrency)) {
      console.error("[CHECKOUT_PAYMENT_CONFIG_ERROR]", {
        country,
        provider: providerKey,
        currency: checkoutCurrency,
      });

      return NextResponse.json(
        {
          message:
            "The selected payment currency is not supported for your location. Please contact support.",
        },
        { status: 400 },
      );
    }

    // ---------------------------------------------------------
    // Currency conversion
    // Preserve store pricing; calculate the amount charged
    // in the customer's payment currency.
    // ---------------------------------------------------------

    const storeCurrency = tenant.currency;
    const paymentCurrency = checkoutCurrency as currencyEnum;

    let exchangeRate = 1;
    let paymentAmount = totalAmount.toNumber();

    if (storeCurrency !== paymentCurrency) {
      const fx = await getExchangeRate(storeCurrency, paymentCurrency);

      const marginPercent = Number(tenant.fxMarginPercent);

      exchangeRate = fx.rate * (1 + marginPercent / 100);

      paymentAmount = convertCurrency(
        totalAmount.toNumber(),
        fx.rate,
        marginPercent,
      );
    }

    // ---------------------------------------------------------
    // 13. Create order items
    // ---------------------------------------------------------

    // ---------------------------------------------------------
    // 13. Create order items
    // ---------------------------------------------------------

    const orderItems = items.map((item: any) => {
      const product = products.find((product) => product.id === item.productId);

      if (!product) {
        throw new Error("Product not found");
      }

      let variant = null;

      if (item.variantId) {
        variant = product.variants.find(
          (variant) => variant.id === item.variantId,
        );

        if (!variant) {
          throw new Error(
            `Selected variant for ${product.name} is no longer available.`,
          );
        }
      }

      // Variant price is authoritative when a variant exists.
      const unitPrice = new Prisma.Decimal(variant?.price ?? product.price);

      return {
        productId: product.id,
        quantity: item.quantity,

        // IMPORTANT:
        // Store the actual price paid for this line item.
        price: unitPrice,

        tenantId: tenant.id,

        variantId: variant?.id,
        variantColor: variant?.color,
        variantSize: variant?.size,

        image: variant?.image || product.images?.[0],
      };
    });
    // ---------------------------------------------------------
    // 14. Create payment reference
    // ---------------------------------------------------------

    const paymentReference = crypto.randomUUID();

    // ---------------------------------------------------------
    // 15. Load customer
    // ---------------------------------------------------------

    const customer = await prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        name: true,
      },
    });

    // ---------------------------------------------------------
    // 16. Create order
    // ---------------------------------------------------------

    const order = await prisma.order.create({
      data: {
        userId,
        tenantId: tenant.id,
        ...(demoMode && demoVisitorId ? { demoVisitorId } : {}),
        storefrontSessionId,

        shippingAddressId,

        totalAmount,
        customerEmail: email,

        // Original store pricing
        currency: storeCurrency,

        // Actual payment gateway amount and currency
        paymentAmount: new Prisma.Decimal(paymentAmount),
        paymentCurrency: paymentCurrency,
        exchangeRate: new Prisma.Decimal(exchangeRate),

        paymentProvider: providerKey,
        paymentMethod,
        paymentReference,
        discountAmount,

        // couponId: coupon?.id ?? null,
        orderCoupons: {
          create: couponCalculations.map((coupon) => ({
            couponId: coupon.couponId,

            code: coupon.code,

            type: coupon.type,

            value: coupon.value,

            discountAmount: coupon.discountAmount,
          })),
        },

        shippingMethodId: shippingMethod.id,
        shippingCost,

        items: {
          create: orderItems,
        },
      },
    });

    // ---------------------------------------------------------
    // 17. Admin notification
    // ---------------------------------------------------------

    await AdminNotificationService.notify({
      type: "NEW_ORDER",
      title: "🛒 New Order",
      message: `${customer?.name ?? "A customer"} placed an order worth ${
        order.currency
      } ${Number(order.totalAmount).toLocaleString()}.`,
      link: `/admin/orders/${order.id}`,
      metadata: {
        orderId: order.id,
        customerId: userId,
        customerName: customer?.name,
        total: Number(order.totalAmount),
        currency: order.currency,
      },
    });

    // ---------------------------------------------------------
    // 18. Decrease stock
    // ---------------------------------------------------------

    for (const item of orderItems) {
      await InventoryService.decreaseStock({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      });
    }

    // ---------------------------------------------------------
    // 20. Initialize order tracking
    // ---------------------------------------------------------

    await prisma.orderTrackingEvent.create({
      data: {
        orderId: order.id,
        tenantId: tenant.id,
        status: "PENDING",
        type: "SYSTEM",
        title: "Order placed",
        description: "Your order has been received and is awaiting processing",
        location: "Online",
      },
    });

    // ---------------------------------------------------------
    // 21. Initialize payment
    // ---------------------------------------------------------

    if (!order.paymentAmount || !order.paymentCurrency) {
      throw new Error("Order payment amount or currency is missing.");
    }

    const provider = getPaymentProvider(order.paymentProvider);

    const payment = await provider.initializePayment({
      email,
      amount: order.paymentAmount.toNumber(),
      currency: order.paymentCurrency,
      reference: order.paymentReference,
      callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/order/${order.id}`,
      storeName: tenant.name,
    });

    if (
      order.paymentProvider === "FLUTTERWAVE" &&
      "transactionId" in payment &&
      payment.transactionId
    ) {
      await prisma.order.update({
        where: {
          id: order.id,
        },
        data: {
          flutterwaveTransactionId: String(payment.transactionId),
        },
      });
    }

    // ---------------------------------------------------------
    // 22. Respond
    // ---------------------------------------------------------

    return NextResponse.json(
      {
        orderId: order.id,
        paymentUrl: payment.authorizationUrl,
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    console.error("[CHECKOUT_ERROR]", error);

    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Failed to create order",
      },
      {
        status: 500,
      },
    );
  }
}
