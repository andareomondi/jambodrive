"use client";

import { MotionConfig, motion, useReducedMotion } from "framer-motion";

/**
 * Runs on every page change. The App Router remounts templates on navigation,
 * so each page eases in without any extra state. Users who prefer reduced
 * motion get an instant change.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        id="main-content"
        tabIndex={-1}
        className="outline-none"
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
