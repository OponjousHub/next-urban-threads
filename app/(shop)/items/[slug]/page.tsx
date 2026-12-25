import { prisma } from "@/utils/prisma";
import { ReviewForm } from "@/components/reviews/reviewForm";
import { ReviewList } from "@/components/reviews/reviewList";
import { RatingSummary } from "@/components/reviews/ratingSummary";
import { notFound } from "next/navigation";
import { getTenant } from "@/lib/tenant/getTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;

  const tenant = await getTenant();

  if (!tenant) {
    throw new Error("Unauthorized");
  }

  const product = await prisma.product.findUnique({
    where: {
      tenantId_slug: {
        tenantId: tenant.id,
        slug,
      },
    },
  });

  if (!product) {
    notFound();
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  const reviews = await prisma.review.findMany({
    where: {
      productId: product.id,
      tenantId: product.tenantId,
      status: "APPROVED",
      ...(demoMode
        ? {
            OR: [
              { demoVisitorId: null },
              ...(demoVisitorId ? [{ demoVisitorId }] : []),
            ],
          }
        : {}),
    },
    include: {
      user: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div className="space-y-10">
      <RatingSummary
        average={product.averageRating}
        count={product.reviewCount}
      />

      <ReviewForm productId={product.id} />

      <ReviewList reviews={reviews} />
    </div>
  );
}
