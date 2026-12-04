"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Edit, Plus, Search, Trash2, Truck } from "lucide-react";
import { useTenant } from "@/store/tenant-provider-context";
import ConfirmationModal from "@/components/modals/ConfirmationModal";
import { appToast } from "@/utils/appToast";
import { formatCurrency } from "@/lib/formatCurrency";
import { useRouter } from "next/navigation";
import AdminPagination from "@/components/admin/tables/AdminPagination";

type ShippingRate = {
  id: string;
  name: string;
  amount: number | string;
  priority: number;
  active: boolean;
  isDefault: boolean;

  minOrderAmount: number | string | null;
  maxOrderAmount: number | string | null;

  minWeight: number | null;
  maxWeight: number | null;

  zone: {
    id: string;
    name: string;
  };

  method: {
    id: string;
    name: string;
  };
};

type Props = {
  rates: ShippingRate[];
};

export default function ShippingRatesPageClient({ rates }: Props) {
  const [search, setSearch] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [rateId, setRateId] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;
  const { tenant } = useTenant();
  const router = useRouter();

  const filtered = useMemo(() => {
    const q = search.toLowerCase();

    return rates.filter((rate) => {
      return (
        rate.name.toLowerCase().includes(q) ||
        rate.zone.name.toLowerCase().includes(q) ||
        rate.method.name.toLowerCase().includes(q)
      );
    });
  }, [rates, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  const visibleRates = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  async function deleteRate(id: string) {
    try {
      setDeleting(true);

      const res = await fetch(`/api/admin/shipping/rates/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();

        throw new Error(data.message ?? "Unable to delete shipping rate.");
      }

      // Close the confirmation modal after successful deletion
      setShowDeleteModal(false);
      setRateId("");

      appToast.success("Success", "Shipping rate deleted successfully.");

      // Refresh the page so the deleted rate disappears
      router.refresh();
    } catch (err: any) {
      console.error(err.message ?? "Unable to delete.");

      appToast.error(
        "Failed",
        err.message || "Could not delete shipping rate!",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}

      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="relative w-full md:w-1/2">
          <Search className="absolute left-4 top-3.5 h-5 w-5 text-gray-400" />

          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search rates..."
            className="w-full rounded-xl border py-3 pl-11 pr-4"
          />
        </div>

        <Link
          href="/admin/shipping/rates/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-black px-5 py-3 text-white hover:bg-neutral-800 md:ml-auto"
        >
          <Plus className="h-4 w-4" />
          New Rate
        </Link>
      </div>

      {/* Empty */}

      {filtered.length === 0 && (
        <div className="rounded-2xl border bg-white py-20 text-center shadow-sm">
          <Truck className="mx-auto h-14 w-14 text-gray-300" />

          <h2 className="mt-4 text-lg font-semibold">
            No shipping rates found.
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Create your first shipping rate.
          </p>

          <Link
            href="/admin/shipping/rates/new"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-black px-5 py-3 text-white"
          >
            <Plus className="h-4 w-4" />
            Create Rate
          </Link>
        </div>
      )}

      {/* Table */}
      {filtered.length > 0 && (
        <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
          <div className="w-full overflow-x-auto overscroll-x-contain">
            <table className="min-w-[1050px] w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-4 text-left">Name</th>

                  <th className="px-5 py-4 text-left">Zone</th>

                  <th className="px-5 py-4 text-left">Method</th>

                  <th className="px-5 py-4 text-left">Price</th>

                  <th className="px-5 py-4 text-left">Conditions</th>

                  <th className="px-5 py-4 text-center">Priority</th>

                  <th className="px-5 py-4 text-center">Status</th>

                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {visibleRates.map((rate) => (
                  <tr key={rate.id} className="border-t">
                    <td className="px-5 py-4">
                      <div className="font-medium">{rate.name}</div>

                      {rate.isDefault && (
                        <span className="mt-1 inline-block rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-700">
                          Default
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">{rate.zone.name}</td>

                    <td className="px-5 py-4">{rate.method.name}</td>

                    <td className="px-5 py-4 font-medium">
                      {formatCurrency(Number(rate.amount), tenant.currency)}
                    </td>

                    <td className="px-5 py-4">
                      <div className="space-y-1 text-xs text-gray-600">
                        {(rate.minOrderAmount !== null ||
                          rate.maxOrderAmount !== null) && (
                          <div>
                            Order:{" "}
                            {formatCurrency(
                              Number(rate.minOrderAmount ?? 0),
                              tenant.currency,
                            )}
                            {" - "}
                            {rate.maxOrderAmount !== null
                              ? formatCurrency(
                                  Number(rate.maxOrderAmount),
                                  tenant.currency,
                                )
                              : "∞"}
                          </div>
                        )}

                        {(rate.minWeight !== null ||
                          rate.maxWeight !== null) && (
                          <div>
                            Weight: {rate.minWeight ?? 0}
                            kg - {rate.maxWeight ?? "∞"}
                            kg
                          </div>
                        )}

                        {rate.minOrderAmount === null &&
                          rate.maxOrderAmount === null &&
                          rate.minWeight === null &&
                          rate.maxWeight === null && (
                            <span className="text-gray-400">
                              Always applies
                            </span>
                          )}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-center">{rate.priority}</td>

                    <td className="px-5 py-4 text-center">
                      <span
                        className={`rounded-full px-3 py-1 text-xs ${
                          rate.active
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {rate.active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/admin/shipping/rates/${rate.id}/edit`}
                          className="rounded-lg border p-2 hover:bg-gray-50"
                        >
                          <Edit className="h-4 w-4" />
                        </Link>

                        <button
                          onClick={() => {
                            setRateId(rate.id);
                            setShowDeleteModal(true);
                          }}
                          disabled={deleting}
                          className="rounded-lg border p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
      <ConfirmationModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={() => deleteRate(rateId)}
        loading={deleting}
        loadingText="Deleting..."
        title="Delete Rate"
        description="Are you sure you want to delete this Rate? This action cannot be undone."
        action="Delete Rate"
        variant="danger"
      />
    </div>
  );
}
