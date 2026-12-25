"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FiLoader } from "react-icons/fi";
import { StatusBadge } from "@/lib/status-badge";
import ConfirmationModal from "../modals/ConfirmationModal";
import { FaArrowLeft } from "react-icons/fa";
import { appToast } from "@/utils/appToast";

type Props = {
  mode?: "create" | "edit";
  coupon?: any;
  revenueGenerated: number;
  avgOrderValue: number;
  totalDiscount: number;
  basePath: string;
};

export default function CouponDetail({
  coupon,
  revenueGenerated,
  avgOrderValue,
  totalDiscount,
  basePath,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [toggling, setToggling] = useState(false);
  const router = useRouter();

  async function toggleCoupon() {
    try {
      setLoading(true);
      setToggling(true);

      const response = await fetch(`/api/coupons/${coupon.id}/toggle`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          active: !coupon.active,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 403) {
        appToast.warning(
          "Not allowed",
          data.message ||
            data.error ||
            "You can only manage coupons created during your own demo session.",
        );
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Could not update coupon",
        );
      }

      appToast.success("Success", "Coupon status updated successfully.");
      router.refresh();
    } catch (error: any) {
      appToast.error("Failed", error.message || "Could not update coupon");
    } finally {
      setLoading(false);
      setToggling(false);
    }
  }

  async function deleteCoupon() {
    try {
      setDeleting(true);

      const response = await fetch(`/api/coupons/${coupon.id}/edit`, {
        method: "DELETE",
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 403) {
        setShowDeleteModal(false);
        appToast.warning(
          "Not allowed",
          data.message ||
            data.error ||
            "You can only manage coupons created during your own demo session.",
        );
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Could not delete coupon",
        );
      }

      appToast.success("Success", "Coupon deleted successfully.");
      router.push(basePath);
      router.refresh();
    } catch (error: any) {
      appToast.error("Failed", error.message || "Could not delete coupon");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="space-y-6 p-4">
        {/* HEADER */}

        <Link
          href={basePath}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <FaArrowLeft size={12} />
          Back to Coupons list
        </Link>
        <div className="rounded-2xl border bg-white p-6 pt-3">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-bold">{coupon.code}</h1>

              <p className="mt-2 text-gray-500">{coupon.description}</p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-sm font-medium ${
                coupon.active
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {coupon.active ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        {/* KPI */}

        <div className="grid gap-4 grid-cols-3 md:grid-cols-3">
          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Discount</p>

            <h3 className="mt-2 text-2xl font-bold">
              {coupon.type === "PERCENTAGE" ? `${coupon.value}%` : coupon.value}
            </h3>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Usage Limit</p>

            <h3 className="mt-2 text-2xl font-bold">
              {coupon.usageLimit ?? "∞"}
            </h3>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Times Used</p>

            <h3 className="mt-2 text-2xl font-bold">{coupon.usedCount}</h3>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Revenue Generated</p>

            <h3 className="mt-2 text-2xl font-bold">{revenueGenerated}</h3>
          </div>
          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Average Order Value</p>

            <h3 className="mt-2 text-2xl font-bold">{avgOrderValue}</h3>
          </div>
          <div className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">Total Discount</p>

            <h3 className="mt-2 text-2xl font-bold">{totalDiscount}</h3>
          </div>
        </div>

        {/* SETTINGS */}

        <div className="rounded-2xl border bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold">Coupon Settings</h2>

          <div className="space-y-2">
            <p>Minimum Order: {coupon.minimumAmount || "None"}</p>

            <p>
              Start:{" "}
              {coupon.startsAt
                ? new Date(coupon.startsAt).toLocaleDateString()
                : "Immediately"}
            </p>

            <p>
              Expiry:{" "}
              {coupon.expiresAt
                ? new Date(coupon.expiresAt).toLocaleDateString()
                : "Never"}
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={toggleCoupon}
              disabled={toggling}
              className={`
    flex items-center gap-2
    rounded-xl px-4 py-2
    font-medium text-white
    transition-all duration-200

    ${
      coupon.active
        ? "bg-amber-500 hover:bg-amber-600"
        : "bg-green-600 hover:bg-green-700"
    }

    disabled:cursor-not-allowed
    disabled:opacity-70
  `}
            >
              {toggling ? (
                <>
                  <FiLoader className="h-4 w-4 animate-spin" />

                  {coupon.active ? "Disabling..." : "Enabling..."}
                </>
              ) : coupon.active ? (
                "Disable Coupon"
              ) : (
                "Enable Coupon"
              )}
            </button>

            <Link
              href={`${basePath}/${coupon.id}/edit`}
              className="rounded-xl border px-4 py-2 hover:bg-slate-50"
            >
              Edit Coupon
            </Link>
          </div>
        </div>

        {/* RECENT ORDERS */}

        <div className="rounded-2xl border bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold">
            Orders Using This Coupon
          </h2>

          <div className="overflow-hidden rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">Order</th>

                  <th className="px-4 py-3 text-left">Customer</th>

                  <th className="px-4 py-3 text-left">Total</th>

                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Discount</th>
                </tr>
              </thead>

              <tbody>
                {coupon.orders.map((order: any) => (
                  <tr key={order.id} className="border-t">
                    <td className="px-4 py-3">#{order.id.slice(-8)}</td>

                    <td className="px-4 py-3">{order.customerEmail}</td>

                    <td className="px-4 py-3">{order.totalAmount}</td>

                    <td className="px-4 py-3">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3">{order.discountAmount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* DANGER */}

        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <h3 className="font-semibold text-red-700">Danger Zone</h3>

          <button
            onClick={() => setShowDeleteModal(true)}
            disabled={loading}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-white"
          >
            Delete Coupon
          </button>
        </div>
      </div>

      <ConfirmationModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={deleteCoupon}
        loading={deleting}
        loadingText="Deleting..."
        title="Delete Coupon"
        description="Are you sure you want to delete this Coupon? This action cannot be undone."
        action="Delete Coupon"
        variant="danger"
      />
    </>
  );
}
