import { getRecentOrders } from "../data/orders";
import { getRecentUsers } from "../data/users";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getLowStockProducts } from "../data/products";
import { formatCurrency } from "../formatCurrency";

export async function getActivities(
  tenantId: string,
  demoVisitorId?: string | null,
) {
  const tenant = await getDefaultTenant();

  if (!tenant) {
    throw new Error("Default tenant not found");
  }

  const [recentOrders, recentUsers, lowStock] = await Promise.all([
    getRecentOrders(tenantId, demoVisitorId),
    getRecentUsers(tenantId, demoVisitorId),
    getLowStockProducts(tenantId, demoVisitorId),
  ]);

  const activities = [
    ...recentOrders.map((order) => ({
      id: `order-${order.id}`,
      type: "order",
      message: `${order.user?.name || "Guest"} placed an order (${formatCurrency(
        Number(order.totalAmount),
        tenant.currency,
      )})`,
      time: order.createdAt,
    })),

    ...recentUsers.map((user) => ({
      id: `user-${user.id}`,
      type: "user",
      message: `${user.name || "New user"} created an account`,
      time: user.createdAt,
    })),

    ...lowStock.map((product) => ({
      id: `stock-${product.id}`,
      type: "stock",
      message: `${product.name} stock running low (${product.stock} left)`,
      time: new Date(),
    })),
  ]
    .sort((a, b) => b.time.getTime() - a.time.getTime())
    .slice(0, 6);

  return activities;
}
