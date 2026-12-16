"use client";

import { AppImage } from "@/components/ui/app-image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Users, Fuel, Zap, ArrowRight, UserCheck, CalendarDays } from "lucide-react";
import type { Car, RentalSearch } from "@/types";
import { StarRating } from "@/components/reviews/star-rating";

interface CarCardProps {
  car: Car;
  days?: number;
  index?: number;
  rentalSearch?: RentalSearch;
}

const FUEL_ICON: Record<string, React.ReactNode> = {
  petrol: <Fuel className="w-4 h-4 text-muted-foreground" />,
  diesel: <Fuel className="w-4 h-4 text-muted-foreground" />,
  hybrid: <Zap className="w-4 h-4 text-muted-foreground" />,
  electric: <Zap className="w-4 h-4 text-muted-foreground" />,
};

function formatType(type: string | null) {
  if (!type) return null;
  if (type === "ssuv") return "Luxury SUV";
  if (type === "wedding") return "Wedding";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function CarCard({
  car,
  days,
  index = 3,
  rentalSearch,
}: CarCardProps) {
  const router = useRouter();
  const prefetchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const search = new URLSearchParams();
  if (rentalSearch?.pickupDate) search.set("from", rentalSearch.pickupDate);
  if (rentalSearch?.returnDate) search.set("to", rentalSearch.returnDate);
  if (rentalSearch?.pickupLocation) {
    search.set("pickup_location", rentalSearch.pickupLocation);
  }
  if (rentalSearch?.returnLocation) {
    search.set("dropoff_location", rentalSearch.returnLocation);
  }
  const query = search.toString();
  const targetHref = `/cars/${car.id}${query ? `?${query}` : ""}`;

  const handleMouseEnter = () => {
    if (!car.available) return;
    prefetchTimerRef.current = setTimeout(() => {
      router.prefetch(targetHref);
    }, 120);
  };

  const handleMouseLeave = () => {
    if (prefetchTimerRef.current) {
      clearTimeout(prefetchTimerRef.current);
    }
  };

  useEffect(() => {
    return () => {
      if (prefetchTimerRef.current) {
        clearTimeout(prefetchTimerRef.current);
      }
    };
  }, []);

  const isAboveFold = index < 3;

  const handlePointerMove = (event: React.PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: y * -3.5, y: x * 3.5 });
  };

  const resetTilt = () => setTilt({ x: 0, y: 0 });

  return (
    <Link
      href={targetHref}
      className="group block h-full select-none active:scale-[0.99] transition-transform duration-150"
      prefetch={false}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => {
        handleMouseLeave();
        resetTilt();
      }}
      onPointerMove={handlePointerMove}
    >
      <Card
        className="relative h-full flex flex-col justify-between overflow-hidden rounded-2xl border-border/80 bg-card shadow-sm transition-[border-color,box-shadow,transform] duration-300 ease-out hover:border-accent/50 hover:shadow-xl"
        style={{
          transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        {/* Top Image Section */}
        <div>
          <div className="relative h-56 w-full bg-secondary/30 overflow-hidden">
            {car.image ? (
              <AppImage
                src={car.image}
                alt={`${car.name} ${car.model}`}
                style={{ viewTransitionName: `car-image-${car.id}` }}
                fill
                priority={isAboveFold}
                loading={isAboveFold ? "eager" : "lazy"}
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                No image available
              </div>
            )}

            {/* Gradient Overlay for Top Badges */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 opacity-70 pointer-events-none" />

            {/* Top Badges */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-10 gap-2">
              {car.type ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide uppercase bg-black/60 text-white backdrop-blur-md border border-white/10 shadow-sm">
                  {formatType(car.type)}
                </span>
              ) : (
                <span />
              )}

              <div>
                {car.available ? (
                  <span className="group/calendar relative inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-accent text-accent-foreground backdrop-blur-md shadow-sm">
                    <CalendarDays className="h-3 w-3" />
                    Available
                    <span className="pointer-events-none absolute right-0 top-full mt-2 hidden w-44 rounded-xl border border-border bg-card p-3 text-left text-[11px] font-medium normal-case text-foreground shadow-xl group-hover/calendar:block">
                      <span className="mb-2 block text-muted-foreground">Next 7 days</span>
                      <span className="grid grid-cols-7 gap-1">
                        {Array.from({ length: 7 }, (_, day) => (
                          <span key={day} className="flex h-5 items-center justify-center rounded-md bg-primary/15 text-[9px] text-primary">{day + 1}</span>
                        ))}
                      </span>
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-destructive text-destructive-foreground backdrop-blur-md shadow-sm">
                    Reserved
                  </span>
                )}
              </div>
            </div>

            {!car.available && (
              <div className="absolute inset-0 bg-background/60 backdrop-blur-[2px] flex items-center justify-center z-10">
                <span className="px-4 py-1.5 rounded-xl bg-background/90 text-foreground font-bold text-xs uppercase tracking-wider border border-border shadow-md">
                  Currently Rented
                </span>
              </div>
            )}
          </div>

          {/* Details Body */}
          <div className="p-5 space-y-4">
            <div>
              <h3 className="font-bold text-lg text-accent tracking-tight leading-snug">
                {car.name}
              </h3>
              <p className="text-xs text-muted-foreground font-medium mt-0.5">
                {car.model}
              </p>
              {(car.reviews ?? 0) > 0 && car.rating ? (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <StarRating value={car.rating} size={12} />
                  <span>
                    {car.rating.toFixed(1)} ({car.reviews})
                  </span>
                </p>
              ) : null}
            </div>

            {/* Specs Line with Driver Indicator */}
            <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground pt-1 ">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-accent/80" />
                <span>{car.seats} Seats</span>
              </div>
              <div className="w-1 h-1 rounded-full bg-border" />
              <div className="flex items-center gap-1.5">
                {FUEL_ICON[car.fuel] ?? (
                  <Fuel className="w-4 h-4 text-accent/80" />
                )}
                <span className="capitalize">{car.fuel}</span>
              </div>
              <div className="w-1 h-1 rounded-full bg-border" />
              <span className="capitalize">{car.transmission}</span>

              {/* Driver Badge Icon (appears after transmission if chauffeured is true) */}
              {car.chauffeured && (
                <>
                  <div className="w-1 h-1 rounded-full bg-border" />
                  <div
                    className="flex items-center gap-1 text-accent font-semibold"
                    title="Includes Driver"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Driver</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Pricing & Full-Width Prominent CTA */}
        <div className="p-5 pt-0 space-y-3">
          <div className="flex items-baseline justify-between border-t border-border/50 pt-3">
            <span className="text-xs text-muted-foreground uppercase font-medium tracking-wider">
              Rental Rate
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-black text-foreground">
                Ksh{" "}
                {days && days > 1
                  ? (car.price * days).toLocaleString()
                  : car.price.toLocaleString()}
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                {days && days > 1 ? `for ${days}d` : "/ day"}
              </span>
            </div>
          </div>

          <div className="w-full py-3 px-4 rounded-xl bg-accent text-accent-foreground font-bold text-xs flex items-center justify-center gap-2 shadow-sm group-hover:bg-accent/90 group-hover:shadow-md transition-all">
            <span>{car.available ? "Book Vehicle" : "View Details"}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </div>
      </Card>
    </Link>
  );
}
