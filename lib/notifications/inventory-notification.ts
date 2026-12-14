import { AdminNotificationType } from "@prisma/client";
import { prisma } from "@/utils/prisma";
import { AdminNotificationService } from "@/app/lib/admin/admin-notification-service";

const LOW_STOCK_LIMIT = 5;

export async function checkInventoryNotification({
  productId,
  variantId,
}: {
  productId: string;
  variantId?: string | null;
}) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { variants: true },
  });

  if (!product) return;

  let stock = product.stock;
  let variantName: string | null = null;

  if (variantId) {
    const variant = product.variants.find((item) => item.id === variantId);

    if (!variant) return;

    stock = variant.stock;
    variantName = [variant.color, variant.size].filter(Boolean).join(" / ");
  }

  if (stock > LOW_STOCK_LIMIT) return;

  const isOutOfStock = stock === 0;

  const type: AdminNotificationType = isOutOfStock
    ? "OUT_OF_STOCK"
    : "LOW_STOCK";

  const productLabel = variantName
    ? `${product.name} (${variantName})`
    : product.name;

  await AdminNotificationService.notify({
    type,
    title: isOutOfStock ? "Out of Stock" : "Low Stock",
    message: isOutOfStock
      ? `${productLabel} is now out of stock.`
      : `${productLabel} has only ${stock} units remaining.`,
    link: "/admin/products",
    metadata: {
      productId: product.id,
      variantId: variantId ?? null,
      stock,
    },
  });
}
