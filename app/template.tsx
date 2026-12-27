"use client";

import { useEffect } from "react";
import { MotionConfig, motion, useReducedMotion } from "framer-motion";

/** False until the first page has mounted, so the first load is never hidden behind a fade. */
let initialLoadDone = false;

/**
 * Runs on every page change. The App Router remounts templates on navigation,
 * so each page eases in without any extra state. Users who prefer reduced
 * motion get an instant change.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    initialLoadDone = true;
  }, []);
  const skip = reduce || !initialLoadDone;
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        id="main-content"
        tabIndex={-1}
        className="outline-none"
        initial={skip ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
