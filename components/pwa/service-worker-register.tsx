"use client";

import { useEffect } from "react";

/** Registers the offline service worker. Production only, so development is never cached. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((error) => console.warn("[PWA] Service worker registration failed:", error));
  }, []);

  return null;
}
