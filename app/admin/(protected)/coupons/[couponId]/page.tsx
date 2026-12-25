import { notFound, redirect } from "next/navigation";
import { prisma } from "@/utils/prisma";
import CouponDetail from "@/components/coupons/coupon-detail";
import { getAuthPayload } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";

type Props = {
  params: Promise<{
    couponId: string;
  }>;
};

export default async function CouponDetailPage({ params }: Props) {
  const { couponId } = await params;

  const { tenant, userId, role } = await getAuthPayload();

  if (!userId) {
    redirect("/login");
  }

  if (role !== "ADMIN" && role !== "OWNER") {
    redirect("/");
  }

  if (!tenant?.id) {
    notFound();
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = await getDemoVisitorId();

  if (demoMode && !demoVisitorId) {
    redirect("/");
  }

  const [coupon, user] = await Promise.all([
    prisma.coupon.findFirst({
      where: {
        id: couponId,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
      },
      include: {
        orderCoupons: {
          include: {
            order: {
              include: {
                user: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    }),

    prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        name: true,
        email: true,
        avatarUrl: true,
      },
    }),
  ]);

  if (!coupon) {
    notFound();
  }

  const admin = {
    name: user?.name,
    email: user?.email,
    avatarUrl: user?.avatarUrl,
  };

  const totalUses = coupon.orderCoupons.length;

  const revenueGenerated = coupon.orderCoupons.reduce(
    (sum, orderCoupon) => sum + Number(orderCoupon.order.totalAmount),
    0,
  );

  const totalDiscount = coupon.orderCoupons.reduce(
    (sum, orderCoupon) => sum + Number(orderCoupon.discountAmount ?? 0),
    0,
  );

  const averageOrderValue = totalUses === 0 ? 0 : revenueGenerated / totalUses;

  const safeCoupon = {
    id: coupon.id,
    code: coupon.code,
    description: coupon.description,
    type: coupon.type,

    value: Number(coupon.value),

    minimumAmount: coupon.minimumAmount ? Number(coupon.minimumAmount) : null,

    usageLimit: coupon.usageLimit,
    usedCount: coupon.usedCount,

    startsAt: coupon.startsAt
      ? new Date(coupon.startsAt).toISOString().slice(0, 16)
      : "",

    expiresAt: coupon.expiresAt
      ? new Date(coupon.expiresAt).toISOString().slice(0, 16)
      : "",

    active: coupon.active,

    tenantId: coupon.tenantId,

    createdAt: coupon.createdAt.toISOString(),
    updatedAt: coupon.updatedAt.toISOString(),

    orders: coupon.orderCoupons.map((orderCoupon) => {
      const order = orderCoupon.order;

      return {
        ...order,

        totalAmount: Number(order.totalAmount),

        discountAmount: Number(orderCoupon.discountAmount ?? 0),

        shippingCost: Number(order.shippingCost ?? 0),

        createdAt: order.createdAt.toISOString(),

        user: {
          ...order.user,
        },
      };
    }),
  };

  return (
    <>
      <AdminHeaderUI
        title="Coupons details"
        subtitle="View coupon details"
        admin={admin}
      />

      <CouponDetail
        coupon={safeCoupon}
        revenueGenerated={revenueGenerated}
        avgOrderValue={Number(averageOrderValue)}
        totalDiscount={totalDiscount}
        basePath="/admin/coupons"
      />
    </>
  );
}
