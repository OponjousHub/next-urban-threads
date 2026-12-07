"use client";

import { useEffect, useState } from "react";
import DashboardKpis from "@/components/admin/dashboard/dashboardKpis";
import DashboardAnalytics from "../../../components/admin/dashboard/dashboardAnalytics";
import DashboardOrders from "../../../components/admin/dashboard/dashboardOrders";
import DashboardInventory from "../../../components/admin/dashboard/dashboardInventory";
import DashboardSalesByCategory from "../../../components/admin/dashboard/dashboardSalesByCategory";
import Link from "next/link";
import { FiBookOpen, FiExternalLink } from "react-icons/fi";

type RecentOrder = {
  id: string;
  customer: string;
  email: string;
  amount: number;
  status: "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  paymentStatus: string;
  date: string;
  currency: string | null;
};

type DashboardProduct = {
  id: string;
  name: string;
  revenue: number;
  sales: number;
  image: string;
};

type OrderStatusStats = {
  pending: {
    count: number;
    revenue: number;
  };
  processing: {
    count: number;
    revenue: number;
  };
  shipped: {
    count: number;
    revenue: number;
  };
  delivered: {
    count: number;
    revenue: number;
  };
  cancelled: {
    count: number;
    revenue: number;
  };
};

type DashboardData = {
  storeMode: string;
  currency: string;
  timezone: string;

  summary: {
    totalRevenue: number;
    totalOrders: number;
    averageOrderValue: number;
    totalCustomers: number;
    newCustomersToday: number;
  };

  lowStock: {
    id: string;
    name: string;
    stock: number;
  }[];

  orderStatus: OrderStatusStats;

  salesByCategory: {
    category: string;
    sales: number;
  }[];

  formattedRecentOrders: RecentOrder[];
  topProducts: DashboardProduct[];
  activities: any[];
};

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData>({
    storeMode: "SINGLE_VENDOR",
    currency: "NGN",
    timezone: "UTC",

    summary: {
      totalRevenue: 0,
      totalOrders: 0,
      averageOrderValue: 0,
      totalCustomers: 0,
      newCustomersToday: 0,
    },

    lowStock: [],

    orderStatus: {
      pending: { count: 0, revenue: 0 },
      processing: { count: 0, revenue: 0 },
      shipped: { count: 0, revenue: 0 },
      delivered: { count: 0, revenue: 0 },
      cancelled: { count: 0, revenue: 0 },
    },

    salesByCategory: [],
    formattedRecentOrders: [],
    topProducts: [],
    activities: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      const res = await fetch("/api/admin/dashboard");
      const json = await res.json();
      setData(json);
      setLoading(false);
    }
    // 237,678.87
    loadDashboard();
  }, []);

  return (
    <>
      {loading && (
        <div className="fixed top-0 left-0 w-full h-1 bg-[var(--color-primary-light)] animate-pulse z-50" />
      )}

      <div className="space-y-8">
        {/* Header */}

        <DashboardKpis />

        <div className="rounded-2xl border border-[var(--color-primary-light)] bg-[var(--color-primary-lighter)] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-white p-3 text-[var(--color-primary)] shadow-sm">
                <FiBookOpen size={24} />
              </div>

              <div>
                <h2 className="text-base font-semibold text-gray-900">
                  Need help managing your store?
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-gray-600">
                  Explore the official RAYNTA documentation for step-by-step
                  guides on store management, products, orders, payments,
                  refunds and more.
                </p>
              </div>
            </div>

            <a
              href="https://doc.raynta.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-medium text-white transition hover:opacity-90"
            >
              Visit Documentation
              <FiExternalLink size={16} />
            </a>
          </div>
        </div>

        <DashboardAnalytics
          lowstock={data?.lowStock}
          orderStatus={data?.orderStatus}
          newCustomers={data?.summary.newCustomersToday}
        />

        <DashboardSalesByCategory
          orderStatus={data?.orderStatus}
          catData={data?.salesByCategory}
          currency={data?.currency}
        />

        <DashboardOrders
          recentOrders={data?.formattedRecentOrders}
          products={data?.topProducts}
          currency={data?.currency}
        />

        <DashboardInventory
          totalCustomer={data.summary.totalCustomers}
          newCustomer={data.summary.newCustomersToday}
          activities={data.activities}
        />
      </div>
    </>
  );
}
