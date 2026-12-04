"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WifiOff } from "lucide-react";

export function SlowNetworkNotice() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    let pending = 0;
    let timer: number | null = null;

    window.fetch = async (...args) => {
      pending += 1;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (pending > 0) setSlow(true);
      }, 8000);

      try {
        return await originalFetch(...args);
      } finally {
        pending -= 1;
        if (pending === 0) {
          if (timer) window.clearTimeout(timer);
          setSlow(false);
        }
      }
    };

    return () => {
      window.fetch = originalFetch;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  return (
    <AnimatePresence>
      {slow && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          role="status"
          className="fixed bottom-20 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-xl backdrop-blur-md"
        >
          <WifiOff className="h-4 w-4 text-accent" />
          This is taking longer than usual
        </motion.div>
      )}
    </AnimatePresence>
  );
}
