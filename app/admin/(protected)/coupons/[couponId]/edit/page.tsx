import { notFound, redirect } from "next/navigation";
import { prisma } from "@/utils/prisma";
import CouponForm from "@/components/coupons/coupon-form";
import { getAuthPayload } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

type Props = {
  params: Promise<{
    couponId: string;
  }>;
};

export default async function EditCouponPage({ params }: Props) {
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

  const safeCoupon = {
    ...coupon,
    value: Number(coupon.value),
    minimumAmount: coupon.minimumAmount ? Number(coupon.minimumAmount) : null,

    startsAt: coupon.startsAt
      ? new Date(coupon.startsAt).toISOString().slice(0, 16)
      : "",

    expiresAt: coupon.expiresAt
      ? new Date(coupon.expiresAt).toISOString().slice(0, 16)
      : "",
  };

  const admin = {
    name: user?.name,
    email: user?.email,
    avatarUrl: user?.avatarUrl,
  };

  return (
    <CouponForm
      mode="edit"
      coupon={safeCoupon}
      basePath="/admin/coupons"
      admin={admin}
    />
  );
}
