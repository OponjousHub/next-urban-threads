import { ProductDetailUI } from "@/components/productDetailsUI";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductDetailSkeleton } from "@/components/products/productDetailSkeleton";
import { prisma } from "@/utils/prisma";
import { getAuthPayload } from "@/lib/server/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

async function getProduct(id: string) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/products/${id}`,
    { cache: "no-store" },
  );

  if (res.status === 404) notFound();
  if (!res.ok) throw new Error("Failed to fetch product");

  return res.json();
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const auth = await getAuthPayload();
  const tenant = await getDefaultTenant();

  if (!tenant) throw new Error("Default tenant not found");

  const role = auth?.role || "GUEST";
  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  const { productId } = await params;
  const product = await getProduct(productId);

  if (!product) notFound();

  const diagnosticReviews = await prisma.review.findMany({
    where: {
      productId,
      tenantId: tenant.id,
    },
    select: {
      id: true,
      productId: true,
      tenantId: true,
      status: true,
      demoVisitorId: true,
    },
  });

  const reviews = await prisma.review.findMany({
    where: {
      productId,
      tenantId: tenant.id,
      status: "APPROVED",
    },
    include: {
      user: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  let canReview = false;
  let userReview = null;

  try {
    const { userId, tenant: authTenant } = await getAuthPayload();

    if (userId && authTenant?.id && (!demoMode || demoVisitorId)) {
      const hasPurchased = await prisma.order.findFirst({
        where: {
          userId,
          tenantId: authTenant.id,
          paymentStatus: "PAID",
          status: "DELIVERED",
          ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
          items: {
            some: { productId },
          },
        },
      });

      userReview = await prisma.review.findFirst({
        where: {
          userId,
          tenantId: authTenant.id,
          productId,
          ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
        },
      });

      const alreadyReviewed = await prisma.review.findFirst({
        where: {
          userId,
          tenantId: authTenant.id,
          productId,
          ...(demoMode ? { demoVisitorId: demoVisitorId! } : {}),
        },
      });

      canReview = !!hasPurchased && !alreadyReviewed;
    }
  } catch (err) {
    console.error(err);
  }

  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailUI
        product={product}
        reviews={reviews}
        canReview={canReview}
        userReview={userReview}
        role={role}
      />
    </Suspense>
  );
}
