"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { appToast } from "@/utils/appToast";

export function UpdateButtons({ id, status }: { id: string; status: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const updateStatus = (newStatus: string) => {
    startTransition(async () => {
      try {
        const response = await fetch("/api/contact/update", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ id, status: newStatus }),
        });

        const data = await response.json();

        if (response.status === 403) {
          appToast.warning(
            "Not allowed",
            data.error ||
              "You can only manage messages created during your own demo session.",
          );
          return;
        }

        if (!response.ok) {
          appToast.error(
            "Error",
            data.error || "Failed to update support message.",
          );
          return;
        }

        appToast.success("Success", "Support message updated.");
        router.refresh();
      } catch {
        appToast.error("Error", "Failed to update support message.");
      }
    });
  };

  return (
    <div className="flex flex-wrap gap-2">
      {status !== "READ" && (
        <button
          disabled={isPending}
          onClick={() => updateStatus("READ")}
          className="text-xs bg-blue-500 text-white px-3 py-1 rounded disabled:opacity-50"
        >
          Mark as Read
        </button>
      )}

      {status !== "RESOLVED" && (
        <button
          disabled={isPending}
          onClick={() => updateStatus("RESOLVED")}
          className="text-xs bg-green-500 text-white px-3 py-1 rounded disabled:opacity-50"
        >
          Resolve
        </button>
      )}

      {status === "RESOLVED" && (
        <button
          disabled={isPending}
          onClick={() => updateStatus("UNREAD")}
          className="text-xs bg-yellow-500 text-white px-3 py-1 rounded disabled:opacity-50"
        >
          Reopen
        </button>
      )}

      <button
        disabled={isPending}
        onClick={() => updateStatus("HIGH_PRIORITY")}
        className="text-xs bg-orange-500 text-white px-3 py-1 rounded disabled:opacity-50"
      >
        🔥 Mark Urgent
      </button>
    </div>
  );
}
