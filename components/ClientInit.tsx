"use client";
import { useEffect } from "react";
import { installClientErrorHandlers } from "@/lib/client-error-helpers";

export default function ClientInit() {
  useEffect(() => {
    installClientErrorHandlers();

    // Register service worker for PWA support
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .catch((err) => console.warn("SW registration failed:", err));
    }
  }, []);

  return null;
}
