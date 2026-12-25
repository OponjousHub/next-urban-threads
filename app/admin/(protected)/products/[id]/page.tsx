import { prisma } from "@/utils/prisma";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { notFound, redirect } from "next/navigation";
import ProductDetails from "@/components/products/productDetails";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const param = await params;
  const tenant = await getDefaultTenant();

  if (!tenant) {
    throw new Error("Default tenant not found");
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    redirect("/");
  }

  const product = await prisma.product.findFirst({
    where: {
      id: param.id,
      tenantId: tenant.id,
    },
    include: {
      variants: true,
    },
  });

  if (!product) return notFound();

  const safeProduct = {
    ...product,
    price: Number(product.price),
    canManage: !demoMode || product.demoVisitorId === demoVisitorId,
  };

  return (
    <>
      <AdminHeaderUI title="Product " subtitle="View product details" />
      <ProductDetails product={safeProduct} basePath="/admin/products" />
    </>
  );
}
