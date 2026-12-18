import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { BackToHome } from "@/components/layout/back-to-home";
import { RoadSteps } from "@/components/services/road-steps";

/**
 * The landing section shared by every service page: a photo hero with one real fact
 * panel, a three-step "how it works", two photo-led highlights, and a closing call to
 * action. It sits above the service's own booking or quote flow, which the buttons
 * scroll to (the flow's wrapper carries id="book").
 */

export interface LandingPhoto {
  src: string;
  alt: string;
  /** CSS object-position, for photos whose subject is off-centre. */
  position?: string;
}

export interface ServiceLandingProps {
  /** "dark" matches pages that sit on a near-black background. */
  tone?: "light" | "dark";
  title: string;
  promise: string;
  hero: LandingPhoto;
  cta: string;
  panel: {
    heading: string;
    rows: { label: string; value?: string }[];
    note?: string;
  };
  stepsHeading: string;
  steps: { title: string; body: string }[];
  highlights: { title: string; body: string; photo: LandingPhoto }[];
  closing: { heading: string; body: string };
}

const TONES = {
  light: {
    page: "bg-background text-foreground",
    muted: "text-muted-foreground",
    line: "border-border",
    closing: "bg-foreground text-background",
    closingMuted: "text-background/75",
  },
  dark: {
    page: "bg-neutral-950 text-white",
    muted: "text-white/70",
    line: "border-white/15",
    closing: "bg-neutral-900 text-white",
    closingMuted: "text-white/70",
  },
} as const;

const BUTTON =
  "inline-flex h-14 items-center justify-center gap-2 rounded-full bg-accent px-8 text-base font-semibold text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black";

export function ServiceLanding(props: ServiceLandingProps) {
  const tone = TONES[props.tone ?? "light"];

  return (
    <>
      <section className="relative isolate flex min-h-[88svh] items-end overflow-hidden bg-neutral-950 text-white">
        <AppImage
          src={props.hero.src}
          alt={props.hero.alt}
          fill
          priority
          sizes="100vw"
          className="scroll-parallax -z-10 object-cover"
          style={{ objectPosition: props.hero.position ?? "center" }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/55 to-black/35 sm:via-black/40"
        />

        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-12 pt-28 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-end lg:px-8 lg:pb-16">
          <div>
            <BackToHome tone="onDark" className="mb-8" />
            <h1 className="max-w-3xl text-balance font-display text-5xl font-medium leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
              {props.title}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/85 sm:text-lg sm:leading-8">
              {props.promise}
            </p>
            <div className="mt-8">
              <Link href="#book" className={BUTTON}>
                {props.cta}
                <ArrowDown className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <aside
            className="rounded-3xl bg-background/95 p-6 text-foreground shadow-2xl backdrop-blur sm:p-7"
            aria-label={props.panel.heading}
          >
            <h2 className="font-display text-2xl font-medium leading-tight">
              {props.panel.heading}
            </h2>
            {props.panel.rows.length > 0 ? (
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {props.panel.rows.map((row) => (
                  <li
                    key={row.label}
                    className="flex items-baseline justify-between gap-4 py-3 text-sm"
                  >
                    <span className="text-muted-foreground">{row.label}</span>
                    {row.value && (
                      <span className="font-semibold tabular-nums text-foreground">
                        {row.value}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
            {props.panel.note && (
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {props.panel.note}
              </p>
            )}
          </aside>
        </div>
      </section>

      <section className={`${tone.page}`} aria-labelledby="landing-steps">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <h2
            id="landing-steps"
            className="max-w-2xl font-display text-3xl font-medium leading-tight tracking-tight sm:text-4xl"
          >
            {props.stepsHeading}
          </h2>
          <RoadSteps steps={props.steps} tone={tone} />
        </div>
      </section>

      <section className={`${tone.page} border-t ${tone.line}`}>
        <div className="mx-auto max-w-6xl space-y-16 px-4 py-16 sm:px-6 sm:py-20 lg:space-y-24 lg:px-8">
          {props.highlights.map((item, index) => (
            <article
              key={item.title}
              className="grid items-center gap-8 md:grid-cols-2 md:gap-14"
            >
              <div
                className={`relative aspect-[4/3] overflow-hidden rounded-3xl ${index % 2 === 1 ? "md:order-2" : ""}`}
              >
                <AppImage
                  src={item.photo.src}
                  alt={item.photo.alt}
                  fill
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="scroll-parallax object-cover"
                  style={{ objectPosition: item.photo.position ?? "center" }}
                />
              </div>
              <div>
                <h3 className="font-display text-3xl font-medium leading-tight tracking-tight sm:text-4xl">
                  {item.title}
                </h3>
                <p
                  className={`mt-4 max-w-md text-base leading-7 ${tone.muted}`}
                >
                  {item.body}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={tone.closing}>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-14 sm:px-6 sm:py-16 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-medium leading-tight sm:text-4xl">
              {props.closing.heading}
            </h2>
            <p className={`mt-3 text-base leading-7 ${tone.closingMuted}`}>
              {props.closing.body}
            </p>
          </div>
          <Link href="#book" className={`${BUTTON} shrink-0`}>
            {props.cta}
            <ArrowDown className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
