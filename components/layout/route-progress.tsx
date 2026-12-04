"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";

export function RouteProgress() {
  const pathname = usePathname();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setProgress(18);
    const first = window.setTimeout(() => setProgress(72), 120);
    const second = window.setTimeout(() => setProgress(100), 420);
    const reset = window.setTimeout(() => setProgress(0), 720);

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
      window.clearTimeout(reset);
    };
  }, [pathname]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px]" aria-hidden="true">
      <motion.div
        className="h-full origin-left bg-accent shadow-[0_0_12px_hsl(var(--accent))]"
        animate={{ width: `${progress}%`, opacity: progress === 0 ? 0 : 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}
