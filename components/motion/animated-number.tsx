"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";

/**
 * Counts from the previous value to the new one whenever it changes. Used where a
 * number answers the customer's own input, such as the price after choosing dates.
 */
export function AnimatedNumber({
  value,
  prefix = "",
  locale = "en-KE",
}: {
  value: number;
  prefix?: string;
  locale?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const from = previous.current;
    previous.current = value;
    const format = (n: number) => `${prefix}${Math.round(n).toLocaleString(locale)}`;
    if (reduce || from === value) {
      node.textContent = format(value);
      return;
    }
    const controls = animate(from, value, {
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (current) => {
        node.textContent = format(current);
      },
    });
    return () => controls.stop();
  }, [value, prefix, locale, reduce]);

  return (
    <span ref={ref} className="tabular-nums">
      {`${prefix}${value.toLocaleString(locale)}`}
    </span>
  );
}
