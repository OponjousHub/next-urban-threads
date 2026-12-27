"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function DemoVisitorInitializer() {
  const initialized = useRef(false);
  const router = useRouter();

  useEffect(() => {
    if (initialized.current) return;

    initialized.current = true;

    const initializeVisitor = async () => {
      try {
        const response = await fetch("/api/demo/visitor", {
          method: "POST",
          cache: "no-store",
        });

        if (!response.ok) {
          console.error("Demo visitor initialization failed.");
          return;
        }

        const data = await response.json();

        if (data.demoActive) {
          router.refresh();
        }
      } catch (error) {
        console.error("Demo visitor initialization failed:", error);
      }
    };

    initializeVisitor();
  }, [router]);

  return null;
}
