"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AppImage } from "@/components/ui/app-image";

const HERO_IMAGES = [
  { src: "/hero/car1.webp", alt: "Premium car prepared for hire in Nairobi" },
  { src: "/hero/car2.webp", alt: "Car available for hire across Kenya" },
  { src: "/hero/car3.webp", alt: "Car ready for a road trip with Cosmara" },
] as const;

const SLIDE_DURATION = 6000;

const EASE = [0.22, 1, 0.36, 1] as const;

export function HeroCarousel() {
  const reduceMotion = useReducedMotion();
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % HERO_IMAGES.length);
    }, SLIDE_DURATION);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  return (
    <section className="relative flex min-h-[100svh] w-full items-center overflow-hidden bg-[hsl(80_14%_8%)]">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.4, ease: EASE }}
        className="absolute inset-0 z-0"
      >
        {HERO_IMAGES.map((img, i) => (
          <div
            key={img.src}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              i === current ? "opacity-100" : "opacity-0"
            }`}
          >
            <AppImage
              src={img.src}
              alt={img.alt}
              fill
              priority={i === 0}
              loading={i === 0 ? "eager" : "lazy"}
              unoptimized
              className="object-cover object-[58%_center]"
              sizes="100vw"
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-[hsl(80_14%_8%/0.92)] via-[hsl(80_14%_8%/0.58)] to-[hsl(80_14%_8%/0.12)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(80_14%_8%/0.72)] via-transparent to-transparent" />
      </motion.div>

      <div className="relative z-20 mx-auto w-full max-w-7xl px-4 pb-10 pt-24 sm:px-6 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : "hidden"}
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.11, delayChildren: 0.18 } },
          }}
          className="mx-auto flex max-w-3xl flex-col items-center text-center"
        >
          <motion.div
            variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <AppImage
              src="/favicon.ico"
              alt="Cosmara logo"
              width={80}
              height={80}
              priority
              className="rounded-full shadow-lg ring-1 ring-white/20"
            />
          </motion.div>

          <motion.span
            variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.5, ease: EASE }}
            className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[hsl(42_25%_91%)] backdrop-blur-sm"
          >
            <span className="h-2 w-2 rounded-full bg-accent" />
            Cosmara Group
          </motion.span>

          <motion.h1
            variants={{ hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.7, ease: EASE }}
            className="mt-5 font-display text-5xl font-medium leading-[0.92] tracking-[-0.04em] text-[hsl(45_30%_97%)] text-balance md:text-7xl"
          >
            One family of services.
            <span className="block text-accent">One account.</span>
          </motion.h1>

          <motion.p
            variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mt-6 max-w-2xl text-base leading-relaxed text-[hsl(45_30%_97%/0.76)] md:text-lg"
          >
            Car hire, airport transfers, wedding transport, tours and the services we add next, all under one name.
            Sign in once and move between them.
          </motion.p>

          <motion.div
            variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
            transition={{ duration: 0.5 }}
            className="mt-10"
          >
            <a
              href="#services"
              className="inline-flex items-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
            >
              Explore our services
            </a>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
