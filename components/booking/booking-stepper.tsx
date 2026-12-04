"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";

export type BookingStep = "details" | "confirm" | "pay" | "done";

const STEPS: { key: BookingStep; label: string }[] = [
  { key: "details", label: "Details" },
  { key: "confirm", label: "Confirm" },
  { key: "pay", label: "Pay" },
  { key: "done", label: "Done" },
];

export function BookingStepper({ step }: { step: BookingStep }) {
  const activeIndex = STEPS.findIndex((item) => item.key === step);

  return (
    <div className="px-6 pb-5 pt-4" aria-label="Booking progress">
      <ol className="grid grid-cols-4 items-start">
        {STEPS.map((item, index) => {
          const complete = index < activeIndex;
          const active = index === activeIndex;
          return (
            <li key={item.key} className="relative text-center">
              {index > 0 && (
                <span className="absolute right-1/2 top-3 h-px w-full bg-border">
                  {index <= activeIndex && (
                    <motion.span
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="block h-full origin-left bg-accent"
                    />
                  )}
                </span>
              )}
              <span
                className={`relative mx-auto flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold transition-colors ${
                  complete
                    ? "border-accent bg-accent text-accent-foreground"
                    : active
                      ? "border-accent bg-card text-accent ring-4 ring-accent/10"
                      : "border-border bg-card text-muted-foreground"
                }`}
              >
                {complete ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><Check className="h-3.5 w-3.5" /></motion.span> : index + 1}
              </span>
              <span className={`mt-1.5 block text-[10px] font-semibold ${active || complete ? "text-foreground" : "text-muted-foreground"}`}>
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
