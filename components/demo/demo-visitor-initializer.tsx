"use client";

import { useEffect, useRef } from "react";

export default function DemoVisitorInitializer() {
  const initialized = useRef(false);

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
        }
      } catch (error) {
        console.error("Unable to initialize demo visitor:", error);
      }
    };

    initializeVisitor();
  }, []);

  return null;
}
