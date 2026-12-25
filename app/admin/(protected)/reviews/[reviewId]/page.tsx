import { notFound } from "next/navigation";
import { prisma } from "@/utils/prisma";
import ReviewDetail from "@/components/reviews/review-detail";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";
import { getAuthPayload } from "@/lib/server/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { redirect } from "next/navigation";

type Props = {
  params: Promise<{
    reviewId: string;
  }>;
};

export default async function VendorReviewPage({ params }: Props) {
  const { reviewId } = await params;
  const { userId, role } = await getAuthPayload();

  if (!userId) {
    redirect("/login");
  }

  if (role !== "ADMIN" && role !== "OWNER") {
    redirect("/");
  }

  const tenant = await getDefaultTenant();

  if (!tenant) {
    notFound();
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    notFound();
  }

  const review = await prisma.review.findFirst({
    where: {
      id: reviewId,
      tenantId: tenant.id,
      ...(demoMode ? { demoVisitorId } : {}),
    },
    include: {
      user: true,
      order: true,
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          thumbnail: true,
          price: true,
          averageRating: true,
        },
      },
    },
  });

  const [moderationHistory, customerOrders, user] = await Promise.all([
    prisma.reviewModerationHistory.findMany({
      where: {
        reviewId: reviewId,
      },
      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.order.findMany({
      where: {
        userId: review?.userId,
        tenantId: tenant.id,
        ...(demoMode ? { demoVisitorId } : {}),
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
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

  const totalSpent = customerOrders.reduce(
    (sum, order) => sum + Number(order.totalAmount),
    0,
  );

  const totalOrders = customerOrders.length;

  const firstPurchase =
    customerOrders.length > 0
      ? customerOrders[customerOrders.length - 1].createdAt
      : null;

  const lastPurchase =
    customerOrders.length > 0 ? customerOrders[0].createdAt : null;

  if (!review) {
    notFound();
  }

  const safeReview = JSON.parse(
    JSON.stringify(review, (_, value) =>
      typeof value === "object" &&
      value !== null &&
      value.constructor?.name === "Decimal"
        ? Number(value)
        : value,
    ),
  );

  const customerPurchaseContext = {
    totalSpent,
    totalOrders,
    firstPurchase,
    lastPurchase,

    recentOrders: customerOrders.slice(0, 5).map((order) => ({
      id: order.id,
      createdAt: order.createdAt,
      totalAmount: Number(order.totalAmount),
      status: order.status,
      items: order.items.length,
    })),
  };

  const admin = {
    name: user?.name,
    email: user?.email,
    avatarUrl: user?.avatarUrl,
  };

  return (
    <>
      <AdminHeaderUI
        title="Reviews"
        subtitle="View review details"
        admin={admin}
      />
      <ReviewDetail
        review={safeReview}
        moderationHistory={moderationHistory}
        customerContext={customerPurchaseContext}
        isAdmin={true}
        role={role}
      />
    </>
  );
}
