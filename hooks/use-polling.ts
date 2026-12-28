"use client";

import { useEffect, useRef } from "react";

const DEFAULT_INTERVAL_MS = 30_000;

/**
 * Runs `callback` every `intervalMs` while the tab is visible, and again when the tab
 * becomes visible. Replaces the Supabase realtime subscriptions, which the backend does not provide.
 */
export function usePolling(callback: () => void | Promise<void>, intervalMs = DEFAULT_INTERVAL_MS) {
  const latest = useRef(callback);

  useEffect(() => {
    latest.current = callback;
  }, [callback]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void latest.current();
    };
    const id = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);
}
