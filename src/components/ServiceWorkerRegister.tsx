// ServiceWorkerRegister.tsx
"use client";
import { useEffect } from "react";

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const swUrl = `${window.location.origin}/sw.js`;
      navigator.serviceWorker
        .register(swUrl, { scope: "/" })
        .then(() => console.log("✅ Service Worker registered:", swUrl))
        .catch((err) => console.error("❌ Service Worker registration failed:", err));
    }
  }, []);

  return null;
}
