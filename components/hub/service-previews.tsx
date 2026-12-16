"use client";

import { motion, useReducedMotion } from "framer-motion";
import { AppImage } from "@/components/ui/app-image";
import type { ServiceKey } from "@/lib/platform/registry";

const FRAME = "relative mb-5 h-40 w-full overflow-hidden rounded-xl bg-muted sm:h-44";

const CAR_PHOTOS = ["/car/1.jpeg", "/car/5.jpeg", "/car/9.jpeg"];
const TOUR_PHOTOS = ["/tours/maasai-mara.jpg", "/tours/amboseli.jpg", "/tours/diani.jpg"];

/** Service-specific photo or scene at the top of each homepage card. Motion is skipped for reduced-motion users. */
export function ServicePreview({ serviceKey }: { serviceKey: ServiceKey }) {
  const reduce = useReducedMotion();
  const still = !!reduce;

  switch (serviceKey) {
    case "cars":
      return (
        <div className={FRAME} aria-hidden="true">
          <AppImage src="/hero/car1.webp" alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          <span className="absolute bottom-3 left-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold text-foreground">Economy to safari</span>
        </div>
      );

    case "airport":
      return (
        <div className={`${FRAME} bg-gradient-to-br from-accent/15 via-secondary to-card`} aria-hidden="true">
          <svg className="absolute inset-x-6 top-6 h-20 w-[calc(100%-3rem)] overflow-visible" viewBox="0 0 260 80" fill="none" preserveAspectRatio="none">
            <path d="M6 70 Q130 -10 254 70" className="stroke-accent" strokeWidth="2" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="absolute left-6 top-[68px] h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-accent ring-4 ring-accent/20" />
          <span className="absolute right-6 top-[68px] h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-accent bg-card" />
          <motion.span
            className="absolute left-6 top-[68px] h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-foreground"
            animate={still ? undefined : { left: ["0%", "100%"] }}
            style={{ marginLeft: 2 }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />
          <div className="absolute bottom-3 left-6 right-6 flex justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Pickup</span>
            <span>Terminal</span>
          </div>
        </div>
      );

    case "weddings":
      return (
        <div className={FRAME} aria-hidden="true">
          <AppImage src="/car/14.jpeg" alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="absolute bottom-16 text-xl text-white drop-shadow"
              style={{ left: `${18 + i * 22}%` }}
              animate={still ? undefined : { y: [0, -30, -36], opacity: [0, 1, 0] }}
              transition={{ duration: 3, repeat: Infinity, delay: i * 0.9, ease: "easeOut" }}
            >
              ♥
            </motion.span>
          ))}
          <span className="absolute bottom-3 left-3 font-display text-lg italic text-white">Say yes in style</span>
        </div>
      );

    case "tours":
      return (
        <div className={`${FRAME} grid grid-cols-3 gap-1 p-1`} aria-hidden="true">
          {TOUR_PHOTOS.map((src, i) => (
            <motion.div
              key={src}
              className="relative overflow-hidden rounded-lg"
              initial={still ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.15, duration: 0.5 }}
            >
              <AppImage src={src} alt="" fill sizes="(min-width: 768px) 11vw, 33vw" className="object-cover" />
            </motion.div>
          ))}
        </div>
      );

    case "gallery":
      return (
        <div className={`${FRAME} bg-foreground px-4 py-5`} aria-hidden="true">
          <div className="absolute inset-x-0 top-1.5 flex justify-around px-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="h-1.5 w-2.5 rounded-sm bg-background/50" />
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-1.5 flex justify-around px-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className="h-1.5 w-2.5 rounded-sm bg-background/50" />
            ))}
          </div>
          <div className="absolute inset-x-4 bottom-5 top-5 flex gap-2">
            {CAR_PHOTOS.map((src, i) => (
              <motion.div
                key={src}
                className="relative flex-1 overflow-hidden rounded-sm"
                initial={still ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.15, duration: 0.4 }}
              >
                <AppImage src={src} alt="" fill sizes="(min-width: 768px) 11vw, 33vw" className="object-cover" />
              </motion.div>
            ))}
          </div>
        </div>
      );

    default:
      return null;
  }
}
