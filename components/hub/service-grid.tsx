"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { surfaceUrl } from "@/lib/routing/surfaces";
import type { ListedService, ServiceKey } from "@/lib/platform/registry";

/**
 * The homepage service grid. Each tile is one link to one service, and its picture shows
 * what that service is: a rotating fleet, a pickup route, a wedding convoy, destinations,
 * a roll of event photos. Services without a custom tile fall back to a plain one, so
 * adding a service to the registry never breaks the page.
 */

const FLEET_PHOTOS = ["/hero/car1.webp", "/hero/car2.webp", "/hero/car3.webp"];

const DESTINATIONS = [
  { name: "Maasai Mara", src: "/tours/maasai-mara.jpg" },
  { name: "Amboseli", src: "/tours/amboseli.jpg" },
  { name: "Diani", src: "/tours/diani.jpg" },
  { name: "Mount Kenya", src: "/tours/mt-kenya.jpg" },
];

const FALLBACK_ROLL = ["/car/2.jpeg", "/car/7.jpeg", "/car/11.jpeg", "/car/16.jpeg", "/car/21.jpeg", "/car/26.jpeg", "/car/30.jpeg", "/car/33.jpeg"];

const AIRPORT_POINTS = ["Upfront fare", "Flight details on booking", "Secure payment"];

const SIZES = "(min-width: 1024px) 50vw, 100vw";

function Tile({ service, className, children }: { service: ListedService; className: string; children: ReactNode }) {
  const base = `group relative isolate flex flex-col overflow-hidden rounded-3xl ${className}`;

  if (service.status !== "live") {
    return (
      <div className={`${base} border border-dashed border-border bg-card/60`}>
        {children}
        <span className="absolute right-4 top-4 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
          Coming soon
        </span>
      </div>
    );
  }

  return (
    <Link
      href={surfaceUrl(service.key)}
      aria-label={`Open ${service.name}`}
      className={`${base} outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-background`}
    >
      {children}
    </Link>
  );
}

/** The one action on each tile. The whole tile is the link; this only signals it. */
function Go({ tone = "light" }: { tone?: "light" | "dark" }) {
  const palette = tone === "light" ? "bg-background/90 text-foreground" : "bg-background/15 text-background";
  return (
    <span
      aria-hidden="true"
      className={`absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full backdrop-blur transition-colors duration-300 group-hover:bg-accent group-hover:text-accent-foreground group-focus-visible:bg-accent group-focus-visible:text-accent-foreground ${palette}`}
    >
      <ArrowUpRight className="h-5 w-5" />
    </span>
  );
}

function PhotoCaption({ service, description = true }: { service: ListedService; description?: boolean }) {
  return (
    <div className="relative z-10 mt-auto p-6 text-white sm:p-8">
      <h3 className="font-display text-3xl font-medium leading-tight sm:text-4xl">{service.name}</h3>
      <p className="mt-1 text-base font-medium text-white/90">{service.tagline}</p>
      {description && <p className="mt-3 max-w-md text-sm leading-6 text-white/80">{service.description}</p>}
    </div>
  );
}

const SCRIM = "absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/5";

function CarsTile({ service }: { service: ListedService }) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const timer = setInterval(() => setActive((i) => (i + 1) % FLEET_PHOTOS.length), 6000);
    return () => clearInterval(timer);
  }, [reduce]);

  return (
    <Tile service={service} className="min-h-[24rem] md:col-span-2 lg:col-span-4 lg:min-h-[30rem]">
      {FLEET_PHOTOS.map((src, i) => (
        <AppImage
          key={src}
          src={src}
          alt=""
          fill
          priority={i === 0}
          sizes={SIZES}
          className={`object-cover transition-opacity duration-[1400ms] ease-in-out ${i === active ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      <div className={SCRIM} />
      <Go />
      <PhotoCaption service={service} />
    </Tile>
  );
}

function AirportTile({ service }: { service: ListedService }) {
  const reduce = useReducedMotion();
  const arc = "M14 92 Q130 -22 246 92";

  return (
    <Tile service={service} className="min-h-[26rem] bg-foreground text-background lg:col-span-2 lg:min-h-[30rem]">
      <Go tone="dark" />
      <div className="relative h-40 shrink-0 overflow-hidden sm:h-48">
        <AppImage
          src="/service/airport-jkia-gate.jpg"
          alt=""
          fill
          sizes={SIZES}
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-foreground" />
      </div>
      <div className="p-6 pr-20 sm:p-8 sm:pr-20">
        <h3 className="font-display text-3xl font-medium leading-tight sm:text-4xl">{service.name}</h3>
        <p className="mt-1 text-base font-medium text-background/80">{service.tagline}</p>
      </div>

      <div className="relative flex flex-1 items-center px-6 sm:px-8" aria-hidden="true">
        <svg viewBox="0 0 260 110" className="h-auto w-full overflow-visible" fill="none">
          <path d={arc} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 6" />
          <circle cx="14" cy="92" r="5" className="fill-accent" />
          <circle cx="246" cy="92" r="5" className="stroke-accent" strokeWidth="2" />
          <circle r="4.5" className="fill-background" cx={reduce ? 130 : undefined} cy={reduce ? 35 : undefined}>
            {!reduce && <animateMotion dur="4.5s" repeatCount="indefinite" path={arc} calcMode="spline" keySplines="0.45 0 0.55 1" keyTimes="0;1" />}
          </circle>
        </svg>
      </div>

      <ul className="mx-6 mb-6 divide-y divide-background/15 border-y border-background/15 text-sm sm:mx-8 sm:mb-8">
        {AIRPORT_POINTS.map((point) => (
          <li key={point} className="flex items-center gap-3 py-3">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            {point}
          </li>
        ))}
      </ul>
    </Tile>
  );
}

function WeddingsTile({ service }: { service: ListedService }) {
  return (
    <Tile service={service} className="min-h-[24rem] md:min-h-[26rem] lg:col-span-3">
      <AppImage
        src="/service/wedding-beach-rings.jpg"
        alt=""
        fill
        sizes={SIZES}
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
      <div className={SCRIM} />
      <Go />
      <PhotoCaption service={service} />
    </Tile>
  );
}

function ToursTile({ service }: { service: ListedService }) {
  return (
    <Tile service={service} className="min-h-[26rem] border border-border bg-card md:col-span-2 lg:col-span-3 lg:min-h-[26rem]">
      <Go />
      <div className="flex h-56 gap-1.5 p-2 sm:h-64">
        {DESTINATIONS.map((place) => (
          <div
            key={place.name}
            className="relative min-w-0 flex-1 overflow-hidden rounded-2xl transition-[flex-grow] duration-500 ease-out hover:flex-[2.4] group-focus-visible:flex-1"
          >
            <AppImage src={place.src} alt="" fill sizes="(min-width: 1024px) 20vw, 40vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <span className="absolute bottom-2 left-2.5 right-2 truncate text-xs font-medium text-white">{place.name}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto p-6 sm:p-8">
        <h3 className="font-display text-3xl font-medium leading-tight text-foreground sm:text-4xl">{service.name}</h3>
        <p className="mt-1 text-base font-medium text-accent">{service.tagline}</p>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">{service.description}</p>
      </div>
    </Tile>
  );
}

function GalleryTile({ service, images }: { service: ListedService; images: string[] }) {
  const photos = images.length >= 4 ? images : FALLBACK_ROLL;

  return (
    <Tile service={service} className="min-h-[20rem] bg-foreground text-background md:col-span-2 lg:col-span-6">
      <Go tone="dark" />
      <div className="p-6 pr-20 sm:p-8 sm:pr-20">
        <h3 className="font-display text-3xl font-medium leading-tight sm:text-4xl">{service.name}</h3>
        <p className="mt-1 text-base font-medium text-background/80">{service.tagline}</p>
      </div>

      <div className="hub-roll-wrap mt-auto overflow-hidden pb-6 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] sm:pb-8">
        <div className="hub-roll flex w-max" aria-hidden="true">
          {[...photos, ...photos].map((src, i) => (
            <div key={`${src}-${i}`} className="shrink-0 pr-3">
              <div className="relative h-36 w-52 overflow-hidden rounded-xl sm:h-44 sm:w-64">
                <AppImage src={src} alt="" fill sizes="256px" className="object-cover" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Tile>
  );
}

;
/** The shop: a warm card with real product photos, so it reads as a shop rather than a placeholder. */
function ShopTile({ service, photos }: { service: ListedService; photos: string[] }) {
  const shown = photos.slice(0, 3);
  return (
    <Tile service={service} className="min-h-[20rem] border border-border bg-card lg:col-span-6">
      <Go />
      <div className="grid flex-1 gap-6 p-6 sm:p-8 md:grid-cols-[1fr_1.2fr] md:items-end">
        <div className="flex flex-col justify-end">
          <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            <ShoppingBag className="h-5 w-5" aria-hidden />
          </span>
          <h3 className="font-display text-3xl font-medium leading-tight text-foreground sm:text-4xl">{service.name}</h3>
          <p className="mt-1 text-base font-medium text-accent">{service.tagline}</p>
          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">{service.description}</p>
        </div>
        <div className="grid grid-cols-3 gap-3" aria-hidden="true">
          {shown.length === 0 && (
          <div className="col-span-3 flex aspect-[3/2] flex-col items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-accent/15 via-secondary to-muted text-center">
            <ShoppingBag className="h-8 w-8 text-accent" aria-hidden />
            <span className="text-xs font-medium text-muted-foreground">Products coming soon</span>
          </div>
        )}
        {shown.map((src, i) => (
          <div key={src} className={`relative overflow-hidden rounded-2xl bg-muted ${i === 1 ? "mt-6" : ""} aspect-[3/4]`}>
            <AppImage
              src={src}
              alt=""
              fill
              sizes="(min-width: 1024px) 14vw, 30vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
          </div>
        ))}
        </div>
      </div>
    </Tile>
  );
}

function PlainTile({ service }: { service: ListedService }) {
  return (
    <Tile service={service} className="min-h-[16rem] border border-border bg-card lg:col-span-2">
      <Go />
      <div className="mt-auto p-6 sm:p-8">
        <h3 className="font-display text-3xl font-medium text-foreground">{service.name}</h3>
        <p className="mt-1 text-base font-medium text-accent">{service.tagline}</p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{service.description}</p>
      </div>
    </Tile>
  );
}

export function ServiceGrid({
  services,
  galleryImages,
  shopPhotos = [],
}: {
  services: ListedService[];
  galleryImages: string[];
  shopPhotos?: string[];
}) {
  const render = (service: ListedService) => {
    const key: ServiceKey = service.key;
    switch (key) {
      case "cars":
        return <CarsTile key={key} service={service} />;
      case "airport":
        return <AirportTile key={key} service={service} />;
      case "weddings":
        return <WeddingsTile key={key} service={service} />;
      case "tours":
        return <ToursTile key={key} service={service} />;
      case "gallery":
        return <GalleryTile key={key} service={service} images={galleryImages} />;
      case "shop":
        return <ShopTile key={key} service={service} photos={shopPhotos} />;
      default:
        return <PlainTile key={key} service={service} />;
    }
  };

  return <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">{services.map(render)}</div>;
}
