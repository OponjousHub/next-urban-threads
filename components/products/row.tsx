"use client";

import { FiEdit, FiTrash2 } from "react-icons/fi";
import { useRouter } from "next/navigation";
import { useTenant } from "@/store/tenant-provider-context";
import { formatCurrency } from "@/lib/formatCurrency";
import { appToast } from "@/utils/appToast";

export default function Row({
  product,
  onDeleteClick,
  query,
  basePath,
}: {
  product: any;
  onDeleteClick: (product: any) => void;
  query?: string;
  basePath: string;
}) {
  const router = useRouter();
  const { tenant } = useTenant();

  function highlight(text: string, query: string) {
    if (!query) return text;

    const parts = text.split(new RegExp(`(${query})`, "gi"));

    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <span key={i} className="bg-yellow-200 rounded px-1">
          {part}
        </span>
      ) : (
        part
      ),
    );
  }

  function warnOwnership() {
    appToast.warning(
      "Not allowed",
      "You can only edit or delete products you created.",
    );
  }

  function handleEdit() {
    if (!product.canManage) {
      warnOwnership();
      return;
    }

    router.push(`${basePath}/${product.id}/edit`);
  }

  function handleDelete() {
    if (!product.canManage) {
      warnOwnership();
      return;
    }

    onDeleteClick(product);
  }

  const stockStatus =
    product.stock === 0 ? "out" : product.stock <= 5 ? "low" : "ok";

  return (
    <tr className="border-t hover:bg-gray-50 transition h-16">
      <td
        className="p-4 cursor-pointer"
        onClick={() => router.push(`${basePath}/${product.id}`)}
      >
        <div className="flex items-center gap-3 h-full">
          {product.images?.[0] ? (
            <img
              src={product.images[0]}
              alt={product.name}
              className="w-10 h-10 rounded-lg object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-gray-200" />
          )}

          <div className="flex flex-col justify-center h-full">
            <p className="font-medium">
              {highlight(product.name, query || "")}
            </p>
            <p className="text-xs text-gray-500">ID: {product.id}</p>
          </div>
        </div>
      </td>

      <td className="align-middle">
        {formatCurrency(product.price, tenant.currency)}
      </td>

      <td className="align-middle">
        <span
          className={`text-xs px-2 py-1 rounded-full ${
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
              : product.stock}
        </span>
      </td>

      <td className="pr-4 align-middle">
        <div className="flex justify-end items-center gap-2 h-full">
          <button
            type="button"
            onClick={handleEdit}
            className="text-gray-600 hover:text-blue-600"
            title="Edit product"
          >
            <FiEdit size={18} />
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className="text-gray-600 hover:text-red-600"
            title="Delete product"
          >
            <FiTrash2 size={18} />
          </button>
        </div>
      </td>
    </tr>
  );
}
