"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WifiOff } from "lucide-react";

/** How long a request can stay open before the notice appears. */
const SLOW_AFTER_MS = 8_000;

export function SlowNetworkNotice() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    let pending = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const clearTimer = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };

    window.fetch = async (...args) => {
      pending += 1;
      // Start the timer on the first request only. Restarting it per request would
      // keep delaying the notice while polling runs.
      if (pending === 1) {
        timer = setTimeout(() => {
          timer = null;
          if (pending > 0) setSlow(true);
        }, SLOW_AFTER_MS);
      }

      try {
        return await originalFetch(...args);
      } finally {
        pending -= 1;
        if (pending === 0) {
          clearTimer();
          setSlow(false);
        }
      }
    };

    return () => {
      window.fetch = originalFetch;
      clearTimer();
    };
  }, []);

  return (
    // Stays mounted so screen readers announce the notice when it appears.
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-[70] flex justify-center sm:inset-x-6"
    >
      <AnimatePresence>
        {slow && (
          <motion.div
            key="slow-network"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="flex max-w-full items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground shadow-xl backdrop-blur-md sm:rounded-full"
          >
            <WifiOff className="h-4 w-4 shrink-0 text-accent" aria-hidden />
            <span className="min-w-0">This is taking longer than usual</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
