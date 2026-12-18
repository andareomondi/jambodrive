"use client";

import { useRef, useState } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { Car } from "lucide-react";

/**
 * "How it works" as a road. A car drives down the page as the visitor scrolls, and each
 * step lights up when the car reaches it. With reduced motion on, every step shows as
 * reached and the car sits at the end of the road.
 */
export function RoadSteps({
  steps,
  tone,
}: {
  steps: { title: string; body: string }[];
  tone: { line: string; muted: string };
}) {
  const ref = useRef<HTMLOListElement>(null);
  const reduceMotion = useReducedMotion();
  const [reached, setReached] = useState(0);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 80%", "end 60%"],
  });
  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });
  const carTop = useTransform(progress, [0, 1], ["0%", "100%"]);

  useMotionValueEvent(progress, "change", (value) => {
    const count = steps.reduce((total, _, index) => {
      const threshold = steps.length > 1 ? index / (steps.length - 1) : 0;
      return value >= threshold - 0.02 ? total + 1 : total;
    }, 0);
    setReached(count);
  });

  const reachedCount = reduceMotion ? steps.length : reached;

  return (
    <ol ref={ref} className="relative mt-12 max-w-3xl">
      {/* The road */}
      <div
        aria-hidden="true"
        className="absolute bottom-6 left-[19px] top-6 w-0 border-l-2 border-dashed border-accent/40"
      />
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          className="absolute left-0 top-6 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg shadow-accent/30"
          style={{ top: carTop, marginTop: -20, bottom: "auto" }}
        >
          <Car className="h-5 w-5" />
        </motion.div>
      )}
      {reduceMotion && (
        <div
          aria-hidden="true"
          className="absolute bottom-6 left-0 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg shadow-accent/30"
        >
          <Car className="h-5 w-5" />
        </div>
      )}

      {steps.map((step, index) => {
        const isReached = index < reachedCount;
        return (
          <li key={step.title} className="relative pb-12 pl-14 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute left-[13px] top-2 h-3.5 w-3.5 rounded-full border-2 transition-colors duration-300 ${
                isReached
                  ? "border-accent bg-accent"
                  : `${tone.line} bg-background`
              }`}
            />
            <span
              className={`font-display text-sm font-medium tracking-wide transition-colors duration-300 ${isReached ? "text-accent" : tone.muted}`}
            >
              Step {index + 1}
            </span>
            <h3 className="mt-1 text-xl font-semibold">{step.title}</h3>
            <p className={`mt-2 text-base leading-7 ${tone.muted}`}>
              {step.body}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
