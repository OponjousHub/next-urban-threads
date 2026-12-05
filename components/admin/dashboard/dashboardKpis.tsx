import KpiCard from "../KpiCard";
import { useState, useEffect } from "react";

import {
  FiDollarSign,
  FiShoppingBag,
  FiUsers,
  FiTrendingUp,
  FiRepeat,
  FiBarChart2,
} from "react-icons/fi";

interface KpiData {
  revenue: number;
  revenueChange: number;
  orders: number;
  ordersChange: number;
  avgOrderValue: number;
  avgOrderChange: number;
  customers: number;
  customersChange: number;
  conversionRate: number | null;
  conversionChange: number | null;
  returningCustomerRate: number | null;
  returningCustomerChange: number | null;
  currency: string;
}

export default function DashboardAnalytics() {
  const [kpiData, setKPIData] = useState<KpiData | null>(null);
  const [currency, setCurrency] = useState("NGN");

  // Fetch KPI percentage change
  useEffect(() => {
    async function loadKpiChange() {
      try {
        const res = await fetch("/api/admin/revenue");
        const json = await res.json();

        setKPIData(json);
        setCurrency(json.currency || "NGN");
      } catch (error) {
        console.error("KPI FETCH ERROR:", error);
      }
    }

    loadKpiChange();
  }, []);

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <KpiCard
        title="Total Revenue"
        value={
          kpiData === null || kpiData.returningCustomerRate === null
            ? NaN
            : kpiData.returningCustomerRate
        }
        currency={currency}
        change={kpiData?.revenueChange}
        icon={<FiDollarSign />}
        emptyMessage="Requires at least 10 purchasing customers"
      />

      <KpiCard
        title="Average Order Value"
        value={kpiData?.avgOrderValue ?? NaN}
        currency={currency}
        decimals={2}
        icon={<FiBarChart2 />}
        change={kpiData?.avgOrderChange}
        emptyMessage="No orders yet"
      />

      <KpiCard
        title="Total Orders"
        value={kpiData?.orders ?? NaN}
        icon={<FiShoppingBag />}
        change={kpiData?.ordersChange}
        emptyMessage="No orders yet"
      />

      <KpiCard
        title="Purchasing Customers"
        value={kpiData?.customers ?? NaN}
        icon={<FiUsers />}
        change={kpiData?.customersChange}
        emptyMessage="No customers yet"
      />

      <KpiCard
        title="Conversion Rate"
        value={kpiData === null ? null : kpiData.conversionRate}
        suffix="%"
        change={kpiData?.conversionChange}
        decimals={1}
        icon={<FiTrendingUp />}
        unavailableMessage={
          kpiData?.conversionRate === null
            ? "Need at least 10 sessions before conversion can be calculated."
            : undefined
        }
      />

      <KpiCard
        title="Returning Customers"
        value={kpiData === null ? null : kpiData.returningCustomerRate}
        suffix="%"
        decimals={1}
        icon={<FiRepeat />}
        change={kpiData?.returningCustomerChange}
        unavailableMessage={
          kpiData?.returningCustomerRate === null
            ? "Requires at least 10 purchasing customers."
            : undefined
        }
      />
    </section>
  );
}
