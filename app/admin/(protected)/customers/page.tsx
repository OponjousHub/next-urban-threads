import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import Pagination from "@/components/products/product-pagination";
import { prisma } from "@/utils/prisma";
import Link from "next/link";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";
import { redirect } from "next/navigation";
import { getAuthPayload } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { formatCurrency } from "@/lib/formatCurrency";

export default async function VendorCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
  }>;
}) {
  const queryParams = await searchParams;
  const tenant = await getDefaultTenant();

  const { userId, role } = await getAuthPayload();

  if (!userId) {
    redirect("/login");
  }

  if (role !== "ADMIN" && role !== "OWNER") {
    redirect("/");
  }

  if (!tenant) {
    throw new Error("Default tenant not found");
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    redirect("/");
  }

  const demoCustomerFilter = demoMode
    ? {
        OR: [{ demoVisitorId: null }, { demoVisitorId }],
      }
    : {};

  const demoOrderFilter = demoMode
    ? {
        OR: [{ demoVisitorId: null }, { demoVisitorId }],
      }
    : {};

  // PAGINATION
  const page = Math.max(1, Number(queryParams.page) || 1);
  const pageSize = 10;
  const skip = (page - 1) * pageSize;

  const customerWhere = {
    tenantId: tenant.id,
    role: "USER" as const,
    isDeleted: false,
    ...demoCustomerFilter,
  };

  const [customers, allCustomersCount, user] = await Promise.all([
    prisma.user.findMany({
      where: customerWhere,
      include: {
        orders: {
          where: demoOrderFilter,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: pageSize,
    }),

    prisma.user.count({
      where: customerWhere,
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

  const customerRows = customers.map((customer) => ({
    id: customer.id,
    name: customer.name || "Customer",
    email: customer.email,
    status: customer.status,
    joinedAt: customer.createdAt,

    orders: customer.orders.length,

    spent: customer.orders.reduce(
      (sum, order) => sum + Number(order.totalAmount),
      0,
    ),

    lastOrder:
      customer.orders.length > 0
        ? [...customer.orders].sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
          )[0].createdAt
        : null,
  }));

  const totalCustomers = customerRows.length;

  const repeatBuyers = customerRows.filter(
    (customer) => customer.orders > 1,
  ).length;

  const startOfMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1,
  );

  const newCustomers = customerRows.filter(
    (customer) => customer.joinedAt >= startOfMonth,
  ).length;

  const admin = {
    name: user?.name,
    email: user?.email,
    avatarUrl: user?.avatarUrl,
  };

  const totalPages = Math.ceil(allCustomersCount / pageSize);

  return (
    <>
      <AdminHeaderUI
        title="Customers"
        subtitle="Manage your customers"
        admin={admin}
      />

      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mx-0">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Customers</p>
            <h2 className="mt-2 text-3xl font-bold">{allCustomersCount}</h2>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Repeat Buyers</p>
            <h2 className="mt-2 text-3xl font-bold">{repeatBuyers}</h2>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">New This Month</p>
            <h2 className="mt-2 text-3xl font-bold">{newCustomers}</h2>
          </div>
        </div>

        {/* Customers Table */}
        <div className="mx-0 overflow-hidden rounded-2xl border bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Spent</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Join</th>
                  <th className="px-4 py-3">Last Order</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>

              <tbody>
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-gray-500">
                      No customers yet
                    </td>
                  </tr>
                ) : (
                  customerRows.map((customer) => (
                    <tr key={customer.id} className="border-t hover:bg-gray-50">
                      <td className="px-4 py-4 font-medium">{customer.name}</td>

                      <td className="px-4 py-4 text-gray-600">
                        {customer.email}
                      </td>

                      <td className="px-4 py-4">{customer.orders}</td>

                      <td className="px-4 py-4 font-medium">
                        {formatCurrency(customer.spent, tenant.currency)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            customer.status === "ACTIVE"
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {customer.status}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        {customer.joinedAt.toLocaleDateString()}
                      </td>

                      <td className="px-4 py-4 text-gray-600">
                        {customer.lastOrder
                          ? customer.lastOrder.toLocaleDateString()
                          : "Never"}
                      </td>

                      <td className="px-4 py-4">
                        <Link
                          href={`/admin/customers/${customer.id}`}
                          className="inline-flex items-center gap-2 rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-all hover:bg-gray-200 hover:shadow-sm"
                        >
                          👁 View Customer
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <Pagination
          totalPages={totalPages}
          totalItems={allCustomersCount}
          pageSize={pageSize}
        />
      </div>
    </>
  );
}
