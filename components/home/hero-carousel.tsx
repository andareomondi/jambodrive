"use client";

import { motion, useReducedMotion } from "framer-motion";
import { AppImage } from "@/components/ui/app-image";
import { HeroBookingForm } from "@/components/booking/hero-booking-form";

const STATS = [
  { label: "Fleet Size", value: "100+" },
  { label: "Happy Clients", value: "10k+" },
  { label: "Support", value: "24/7" },
] as const;

const EASE = [0.22, 1, 0.36, 1] as const;

export function HeroCarousel() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="relative flex min-h-[100svh] w-full items-center overflow-hidden bg-[hsl(80_14%_8%)]">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.4, ease: EASE }}
        className="absolute inset-0 z-0"
      >
        <AppImage
          src="/hero/car1.webp"
          alt="Premium car prepared for hire in Nairobi"
          fill
          priority
          loading="eager"
          unoptimized
          className="object-cover object-[58%_center]"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[hsl(80_14%_8%/0.92)] via-[hsl(80_14%_8%/0.58)] to-[hsl(80_14%_8%/0.12)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(80_14%_8%/0.72)] via-transparent to-transparent" />
      </motion.div>

      <div className="relative z-20 mx-auto w-full max-w-7xl px-4 pb-10 pt-24 sm:px-6 lg:px-8">
        <div className="grid items-end gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
          <motion.div
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.11, delayChildren: 0.18 } },
            }}
            className="pb-2"
          >
            <motion.span
              variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.5, ease: EASE }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[hsl(42_25%_91%)] backdrop-blur-sm"
            >
              <span className="h-2 w-2 rounded-full bg-accent" />
              Car hire across Kenya
            </motion.span>

            <motion.h1
              variants={{ hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.7, ease: EASE }}
              className="font-display text-5xl font-medium leading-[0.92] tracking-[-0.04em] text-[hsl(45_30%_97%)] md:text-7xl"
            >
              Your next drive,
              <span className="block text-accent">ready when you are.</span>
            </motion.h1>

            <motion.p
              variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.6, ease: EASE }}
              className="mt-6 max-w-lg text-base leading-relaxed text-[hsl(45_30%_97%/0.76)] md:text-lg"
            >
              Compare verified vehicles, choose your route, and reserve in minutes.
            </motion.p>

            <motion.div
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
              transition={{ duration: 0.5 }}
              className="mt-8 flex flex-wrap gap-8"
            >
              {STATS.map((stat) => (
                <div key={stat.label} className="min-w-[88px]">
                  <p className="text-3xl font-bold text-accent">{stat.value}</p>
                  <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[hsl(45_30%_97%/0.6)]">
                    {stat.label}
                  </p>
                </div>
              ))}
            </motion.div>
          </motion.div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.72, ease: EASE }}
          >
            <HeroBookingForm />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
