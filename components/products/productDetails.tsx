"use client";

import { useRouter } from "next/navigation";
import { appToast } from "@/utils/appToast";
import { useState } from "react";
import { useTenant } from "@/store/tenant-provider-context";
import ConfirmationModal from "../modals/ConfirmationModal";
import { formatCurrency } from "@/lib/formatCurrency";

export default function ProductDetails({
  product,
  basePath,
}: {
  product: any;
  basePath: string;
}) {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  const { tenant } = useTenant();

  const stockStatus =
    product.stock === 0 ? "out" : product.stock <= 5 ? "low" : "ok";

  const canManage = product.canManage !== false;

  function warnOwnership(action: "edit" | "delete") {
    appToast.warning(
      "Not allowed",
      `You can only ${action} products you created.`,
    );
  }

  async function handleDelete() {
    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 403) {
          appToast.warning(
            "Not allowed",
            data?.message || "You can only delete products you created.",
          );
        } else {
          appToast.error(
            "Delete failed",
            data?.message || "Something went wrong",
          );
        }
        return;
      }

      appToast.success("success", "The product has been removed successfully");
      router.push(basePath);
    } catch (err) {
      setDeleting(false);
      appToast.error("Delete failed", "Network error. Try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold">{product.name}</h1>
          <p className="text-sm text-gray-500">Product ID: {product.id}</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => {
              if (!canManage) {
                warnOwnership("edit");
                return;
              }

              router.push(`${basePath}/${product.id}/edit`);
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-md"
          >
            Edit
          </button>

          <button
            className="bg-red-600 text-white px-4 py-2 rounded-md disabled:opacity-50 hover:bg-red-700"
            onClick={() => {
              if (!canManage) {
                warnOwnership("delete");
                return;
              }

              setShowDeleteModal(true);
            }}
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>

          <button
            className="bg-red-600 text-white px-4 py-2 rounded-md disabled:opacity-50 hover:bg-red-700"
            onClick={() => {
              if (!canManage) {
                warnOwnership("delete");
                return;
              }

              setShowDeleteModal(true);
            }}
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>

      {/* GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT */}
        <div className="lg:col-span-2 space-y-6">
          {/* IMAGES */}
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <h2 className="font-semibold mb-4">Images</h2>

            <div className="flex gap-4 flex-wrap">
              {product.images?.map((img: string, i: number) => (
                <img
                  key={i}
                  src={img}
                  className="w-32 h-32 object-cover rounded-lg border"
                />
              ))}
            </div>
          </div>

          {/* DESCRIPTION */}
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <h2 className="font-semibold mb-4">Description</h2>
            <p className="text-gray-600 whitespace-pre-line">
              {product.description || "No description"}
            </p>
          </div>

          {/* VARIANTS */}
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <h2 className="font-semibold mb-4">Variants</h2>

            {/* SIZES */}
            <div className="mb-4">
              <p className="text-sm text-gray-500">Sizes</p>

              <div className="flex gap-2 mt-2 flex-wrap">
                {(
                  Array.from(
                    new Set(
                      (product.variants ?? [])
                        .map((variant: any) => variant.size)
                        .filter(Boolean),
                    ),
                  ) as string[]
                ).map((size) => (
                  <span
                    key={size}
                    className="px-3 py-1 bg-gray-100 rounded-md text-sm"
                  >
                    {size}
                  </span>
                ))}

                {!(product.variants ?? []).some(
                  (variant: any) => variant.size,
                ) && <span className="text-sm text-gray-400">No sizes</span>}
              </div>
            </div>

            {/* COLOURS */}
            <div>
              <p className="text-sm text-gray-500">Colours</p>

              <div className="flex gap-2 mt-2 flex-wrap">
                {(
                  Array.from(
                    new Set(
                      (product.variants ?? [])
                        .map((variant: any) => variant.color)
                        .filter(Boolean),
                    ),
                  ) as string[]
                ).map((color) => (
                  <span
                    key={color}
                    className="px-3 py-1 bg-gray-100 rounded-md text-sm"
                  >
                    {color}
                  </span>
                ))}

                {!(product.variants ?? []).some(
                  (variant: any) => variant.color,
                ) && <span className="text-sm text-gray-400">No colours</span>}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR */}
        <div className="space-y-6">
          {/* PRICE */}
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <h3 className="font-semibold mb-4">Pricing</h3>
            <p className="text-xl font-bold">
              {formatCurrency(product.price, tenant.currency)}
            </p>
          </div>

          {/* STOCK */}
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <h3 className="font-semibold mb-4">Inventory</h3>

            <span
              className={`px-3 py-1 text-sm rounded-full ${
                stockStatus === "out"
                  ? "bg-red-100 text-red-600"
                  : stockStatus === "low"
                    ? "bg-yellow-100 text-yellow-600"
                    : "bg-green-100 text-green-600"
              }`}
            >
              {product.stock === 0
                ? "Out of stock"
                : product.stock <= 5
                  ? `Low (${product.stock})`
                  : `${product.stock} in stock`}
            </span>
          </div>

          {/* META */}
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <h3 className="font-semibold mb-4">Details</h3>

            <div className="space-y-2 text-sm">
              <p>
                <span className="text-gray-500">Category:</span>{" "}
                {product.category}
              </p>
              <p>
                <span className="text-gray-500">Sub Category:</span>{" "}
                {product.subCategory || "-"}
              </p>
              <p>
                <span className="text-gray-500">Featured:</span>{" "}
                {product.featured ? "Yes" : "No"}
              </p>
            </div>
          </div>
        </div>
      </div>
      <ConfirmationModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        loading={deleting}
        loadingText="Deleting..."
        title="Delete Product"
        description="Are you sure you want to delete this product? This action cannot be undone."
        action="Delete Product"
        variant="danger"
      />
    </div>
  );
}
