"use client";

import { useEffect, useState } from "react";
import { StatusBadge } from "@/lib/status-badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import RefundReviewModal from "@/components/refunds/refundReviewModal";
import { useTenant } from "@/store/tenant-provider-context";
import RefundKpis from "@/components/admin/refunds/RefundKpis";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";
import AdminPagination from "@/components/admin/tables/AdminPagination";

type Refund = {
  id: string;
  orderId: string;
  status: string;
  requestedAmount: number;
  processedAmount?: number | null;
  createdAt: string;
  reason: string;
};

type RefundResponse = {
  refunds: Refund[];
  totalRefunds: number;
  requestedRefunds: number;
  approvedRefunds: number;
  processingRefunds: number;
  refundedRefunds: number;
  failedRefunds: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
};

type RefundKpisState = {
  total: number;
  requested: number;
  approved: number;
  processing: number;
  refunded: number;
  failed: number;
};

type AdminProps = {
  admin: {
    name?: string | null;
    email?: string | null;
    avatarUrl?: string | null;
  };
};

export default function RefundsPageUI({ admin }: AdminProps) {
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRefund, setSelectedRefund] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const [kpis, setKpis] = useState<RefundKpisState>({
    total: 0,
    requested: 0,
    approved: 0,
    processing: 0,
    refunded: 0,
    failed: 0,
  });

  const { tenant } = useTenant();

  useEffect(() => {
    fetchRefunds();
  }, []);

  async function fetchRefunds(page = currentPage) {
    try {
      setLoading(true);

      const res = await fetch(`/api/admin/refunds?page=${page}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error("Failed to fetch refunds");
      }

      const data: RefundResponse = await res.json();

      setRefunds(data.refunds);

      setCurrentPage(data.currentPage);
      setTotalPages(data.totalPages);
      setPageSize(data.pageSize);

      setKpis({
        total: data.totalRefunds,
        requested: data.requestedRefunds,
        approved: data.approvedRefunds,
        processing: data.processingRefunds,
        refunded: data.refundedRefunds,
        failed: data.failedRefunds,
      });
    } catch (err) {
      console.error("Failed to load refunds:", err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <p className="p-6">Loading refunds...</p>;
  }

  return (
    <>
      <AdminHeaderUI
        title="Refunds "
        subtitle="Manage Refund request"
        admin={admin}
      />
      <main className="px-3 py-6">
        {/* Refund KPIs */}
        <RefundKpis
          total={kpis.total}
          requested={kpis.requested}
          approved={kpis.approved}
          processing={kpis.processing}
          refunded={kpis.refunded}
          failed={kpis.failed}
        />
        <div className="overflow-hidden rounded-xl border bg-white">
          {/* Refund Table */}
          <div className="w-full overflow-x-auto overscroll-x-contain">
            <table className="min-w-[700px] w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="p-3 text-left">Order</th>
                  <th className="p-3 text-left">Reason</th>
                  <th className="p-3 text-left">Amount</th>
                  <th className="p-3 text-left">Status</th>
                  <th className="p-3 text-left">Date</th>
                </tr>
              </thead>

              <tbody>
                {refunds.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-8 text-center text-sm text-gray-500"
                    >
                      No refund requests found.
                    </td>
                  </tr>
                ) : (
                  refunds.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setSelectedRefund(r.id)}
                      className="cursor-pointer border-t hover:bg-gray-50"
                    >
                      <td className="p-3">{r.orderId}</td>

                      <td className="p-3">{r.reason}</td>

                      <td className="p-3 font-medium">
                        {tenant.currency}
                        {Number(
                          r.status === "REFUNDED"
                            ? (r.processedAmount ?? r.requestedAmount)
                            : r.requestedAmount,
                        ).toFixed(2)}
                      </td>

                      <td className="p-3">
                        <StatusBadge status={r.status} />
                      </td>

                      <td className="p-3">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <AdminPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={kpis.total}
            pageSize={pageSize}
            onPageChange={fetchRefunds}
          />

          {/* Refund Review Modal */}
          <Dialog
            open={!!selectedRefund}
            onOpenChange={(open) => {
              if (!open) {
                setSelectedRefund(null);
              }
            }}
          >
            <DialogContent className="max-w-3xl">
              {selectedRefund && (
                <RefundReviewModal
                  refundId={selectedRefund}
                  onClose={() => setSelectedRefund(null)}
                  onActionComplete={fetchRefunds}
                />
              )}
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </>
  );
}
