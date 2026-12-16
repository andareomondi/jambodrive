"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ServiceKey } from "@/lib/platform/registry";

const FRAME = "relative mb-5 h-28 w-full overflow-hidden rounded-xl";

/** A small, service-specific scene shown at the top of each homepage card. Motion is skipped for reduced-motion users. */
export function ServicePreview({ serviceKey }: { serviceKey: ServiceKey }) {
  const reduce = useReducedMotion();
  const still = !!reduce;

  switch (serviceKey) {
    case "cars":
      return (
        <div className={`${FRAME} bg-gradient-to-b from-secondary to-muted`} aria-hidden="true">
          <div className="absolute inset-x-0 bottom-6 h-px bg-border" />
          <div className="absolute inset-x-0 bottom-[22px] h-px border-t border-dashed border-accent/40" />
          <motion.div
            className="absolute bottom-7 left-4"
            animate={still ? undefined : { x: [0, 120, 120, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", times: [0, 0.45, 0.55, 1] }}
          >
            <svg width="72" height="32" viewBox="0 0 72 32" fill="none">
              <path d="M6 22 L10 12 Q12 9 17 9 L46 9 Q50 9 53 12 L62 16 Q68 17 68 22 L68 25 L6 25 Z" className="fill-accent" />
              <path d="M22 12 L27 17 L44 17 L46 12 Z" className="fill-card" />
              <circle cx="20" cy="25" r="4.5" className="fill-foreground" />
              <circle cx="54" cy="25" r="4.5" className="fill-foreground" />
              <circle cx="66" cy="19" r="1.8" className="fill-warning" />
            </svg>
          </motion.div>
        </div>
      );

    case "airport":
      return (
        <div className={`${FRAME} bg-gradient-to-br from-secondary to-card`} aria-hidden="true">
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 300 112" preserveAspectRatio="none" fill="none">
            <path d="M30 80 Q150 10 270 80" className="stroke-accent/50" strokeWidth="1.5" strokeDasharray="4 5" />
          </svg>
          <span className="absolute bottom-5 left-5 h-3 w-3 rounded-full bg-accent" />
          <span className="absolute bottom-5 right-5 h-3 w-3 rounded-full border-2 border-accent bg-card" />
          <span className="absolute bottom-2 left-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Pickup</span>
          <span className="absolute bottom-2 right-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Terminal</span>
          <motion.span
            className="absolute bottom-[18px] left-[18px] h-2.5 w-2.5 rounded-full bg-foreground"
            animate={still ? undefined : { x: [0, 240], y: [0, -30, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
      );

    case "weddings":
      return (
        <div className={`${FRAME} flex items-center justify-center bg-gradient-to-br from-secondary via-card to-secondary`} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.span
              key={i}
              className="absolute bottom-3 text-lg text-accent"
              style={{ left: `${14 + i * 17}%` }}
              animate={still ? undefined : { y: [0, -36, -40], opacity: [0, 1, 0], rotate: [0, i % 2 ? 25 : -25] }}
              transition={{ duration: 3.6, repeat: Infinity, delay: i * 0.6, ease: "easeOut" }}
            >
              ♥
            </motion.span>
          ))}
          <span className="font-display text-base italic text-foreground/80">Say yes in style</span>
        </div>
      );

    case "tours":
      return (
        <div className={`${FRAME} bg-gradient-to-br from-secondary to-muted`} aria-hidden="true">
          <div className="absolute inset-x-4 top-4 bottom-4 flex gap-2">
            {["bg-accent/30", "bg-accent/50", "bg-accent/70"].map((tone, i) => (
              <motion.div
                key={tone}
                className={`relative flex-1 rounded-lg ${tone}`}
                initial={still ? false : { y: -14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.15, duration: 0.5, ease: "easeOut" }}
              >
                <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-card shadow" />
              </motion.div>
            ))}
          </div>
        </div>
      );

    case "gallery":
      return (
        <div className={`${FRAME} bg-foreground/90 px-3 py-3`} aria-hidden="true">
          <div className="absolute inset-x-0 top-1 flex justify-around px-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="h-1.5 w-2 rounded-sm bg-background/40" />
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-1 flex justify-around px-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="h-1.5 w-2 rounded-sm bg-background/40" />
            ))}
          </div>
          <div className="absolute inset-x-3 top-[18px] bottom-[18px] flex items-center gap-2">
            {["bg-accent/60", "bg-accent/40", "bg-accent/80", "bg-accent/50"].map((tone, i) => (
              <motion.div
                key={tone}
                className={`h-full flex-1 rounded-sm ${tone}`}
                initial={still ? false : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.2, duration: 0.4 }}
              />
            ))}
          </div>
        </div>
      );

    default:
      return null;
  }
}
