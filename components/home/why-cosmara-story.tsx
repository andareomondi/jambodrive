"use client";

import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { Check, Shield, Clock, MapPin } from "lucide-react";
import { useRef } from "react";

const FEATURES = [
  { icon: Check, title: "Instant Booking", desc: "Real-time availability and immediate confirmation without the back-and-forth.", value: "1" },
  { icon: Shield, title: "Premium Protection", desc: "Comprehensive coverage and expert support for total peace of mind.", value: "24/7" },
  { icon: Clock, title: "Flexible Timing", desc: "Daily, weekly, or monthly plans built around how you move.", value: "100%" },
  { icon: MapPin, title: "Doorstep Delivery", desc: "We bring the car to your home, hotel, or airport terminal.", value: "4" },
] as const;

function StoryCard({ feature, index, progress }: { feature: (typeof FEATURES)[number]; index: number; progress: MotionValue<number> }) {
  const scale = useTransform(progress, [0.12 + index * 0.08, 0.42 + index * 0.08], [0.96, 1]);
  const opacity = useTransform(progress, [0.12 + index * 0.08, 0.38 + index * 0.08], [0, 1]);
  const Icon = feature.icon;
  return (
    <motion.div style={{ scale }} className="group relative overflow-hidden rounded-[26px] border border-border/70 bg-card/75 p-6 shadow-[0_20px_55px_rgba(0,0,0,0.14)] backdrop-blur-sm">
      <div className="mb-7 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 border border-transparent ring-1 ring-inset ring-accent/20 group-hover:bg-accent">
        <Icon className="h-5 w-5 text-accent group-hover:text-accent-foreground" />
      </div>
      <motion.span style={{ opacity }} className="absolute right-5 top-5 text-2xl font-bold tabular-nums text-accent/25">{feature.value}</motion.span>
      <h3 className="mb-2 font-display text-2xl leading-none text-foreground">{feature.title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{feature.desc}</p>
    </motion.div>
  );
}

export function WhyCosmaraStory() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const headlineY = useTransform(scrollYProgress, [0, 1], [24, -8]);
  const cardsY = useTransform(scrollYProgress, [0, 1], [48, -16]);

  return (
    <section ref={ref} className="py-20 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-end gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <motion.div style={{ y: headlineY }} className="mx-auto max-w-3xl text-center lg:mx-0 lg:text-left">
            <span className="mb-4 inline-block rounded-full border border-accent/20 bg-accent/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-accent">Why Cosmara</span>
            <h2 className="mb-4 font-display text-4xl font-medium tracking-[-0.04em] text-foreground md:text-6xl">Luxury without the friction</h2>
            <p className="text-base leading-relaxed text-muted-foreground md:text-lg">We’ve stripped away the stress so every reservation feels effortless, personal, and premium from start to finish.</p>
          </motion.div>

          <motion.div style={{ y: cardsY }} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {FEATURES.map((feature, index) => (
              <StoryCard key={feature.title} feature={feature} index={index} progress={scrollYProgress} />
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
