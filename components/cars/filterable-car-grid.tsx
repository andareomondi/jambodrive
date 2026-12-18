"use client";

import { useState, useMemo, useCallback } from "react";
import { usePathname } from "next/navigation";
import { CarCard } from "@/components/cars/car-card";
import {
  CarFilters,
  DEFAULT_FILTERS,
  type FilterState,
} from "@/components/cars/car-filters";
import { EmptyState } from "@/components/common/empty-state";
import { AnimatePresence, motion } from "framer-motion";
import { Car as CarIcon } from "lucide-react";
import type { Car } from "@/types";
import { BackToHome } from "@/components/layout/back-to-home";
import { cn } from "@/lib/utils";

/** Quick category chips. `value` matches the car `type` column; null shows everything. */
const QUICK_CATEGORIES: { label: string; value: string | null }[] = [
  { label: "All cars", value: null },
  { label: "SUVs", value: "suv" },
  { label: "Luxury SUVs", value: "ssuv" },
  { label: "Executive", value: "executive" },
  { label: "Economy", value: "economy" },
  { label: "Vans", value: "vans" },
];

interface FilterableCarGridProps {
  initialCars: Car[];
  /** Cars already booked for the requested dates, computed on the server. */
  unavailableCarIds: string[];
  searchParams: { [key: string]: string | string[] | undefined };
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function listParam(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value.map((v) => v.toLowerCase());
  return typeof value === "string" ? [value.toLowerCase()] : [];
}

/** Reads filter state from the URL so a shared or refreshed link keeps the same view. */
function filtersFromParams(params: SearchParamsRecord): FilterState {
  const driver = firstParam(params.driver);
  const service = firstParam(params.service);
  const chauffeured =
    driver === "chauffeured" || service === "chauffeured"
      ? true
      : driver === "self" || service === "self-chauffeured"
        ? false
        : null;

  const min = Number(firstParam(params.min));
  const max = Number(firstParam(params.max));

  return {
    priceMin: Number.isFinite(min) && min > 0 ? min : DEFAULT_FILTERS.priceMin,
    priceMax: Number.isFinite(max) && max > 0 ? max : DEFAULT_FILTERS.priceMax,
    carType: [...listParam(params.type), ...listParam(params.category)],
    transmission: listParam(params.transmission),
    fuel: listParam(params.fuel),
    search: firstParam(params.q) ?? "",
    chauffeured,
  };
}

type SearchParamsRecord = { [key: string]: string | string[] | undefined };

/** Writes filter state back into the URL without a server round trip. Other params are kept. */
function writeFiltersToUrl(pathname: string, filters: FilterState) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  for (const key of [
    "type",
    "category",
    "transmission",
    "fuel",
    "q",
    "min",
    "max",
    "driver",
  ]) {
    params.delete(key);
  }
  filters.carType.forEach((v) => params.append("type", v));
  filters.transmission.forEach((v) => params.append("transmission", v));
  filters.fuel.forEach((v) => params.append("fuel", v));
  if (filters.search) params.set("q", filters.search);
  if (filters.priceMin > 0) params.set("min", String(filters.priceMin));
  if (filters.priceMax < DEFAULT_FILTERS.priceMax)
    params.set("max", String(filters.priceMax));
  if (filters.chauffeured !== null) {
    params.set("driver", filters.chauffeured ? "chauffeured" : "self");
  }
  // Drop the legacy service param once the driver filter is written, so the two cannot disagree.
  params.delete("service");
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    query ? `${pathname}?${query}` : pathname,
  );
}

export function FilterableCarGrid({
  initialCars,
  unavailableCarIds,
  searchParams,
}: FilterableCarGridProps) {
  const pathname = usePathname();

  const fromParam = firstParam(searchParams.from);
  const toParam = firstParam(searchParams.to);
  const pickupLocationParam = firstParam(searchParams.pickup_location);
  const dropoffLocationParam = firstParam(searchParams.dropoff_location);

  const [filters, setFilters] = useState<FilterState>(() =>
    filtersFromParams(searchParams),
  );

  const updateFilters = useCallback(
    (next: FilterState) => {
      setFilters(next);
      writeFiltersToUrl(pathname, next);
    },
    [pathname],
  );

  const days = useMemo(() => {
    if (!fromParam || !toParam) return 1;
    const diffTime = Math.abs(
      new Date(toParam).getTime() - new Date(fromParam).getTime(),
    );
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
  }, [fromParam, toParam]);

  const bookedIds = useMemo(
    () => new Set(unavailableCarIds),
    [unavailableCarIds],
  );

  const filteredCars = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    return initialCars.filter((car) => {
      if (bookedIds.has(car.id)) return false;

      if (
        search &&
        !car.name.toLowerCase().includes(search) &&
        !car.model.toLowerCase().includes(search)
      ) {
        return false;
      }

      if (car.price < filters.priceMin || car.price > filters.priceMax) {
        return false;
      }

      if (
        filters.carType.length > 0 &&
        !filters.carType.includes(car.type?.toLowerCase() ?? "")
      ) {
        return false;
      }

      if (
        filters.transmission.length > 0 &&
        !filters.transmission.includes(car.transmission)
      ) {
        return false;
      }

      if (filters.fuel.length > 0 && !filters.fuel.includes(car.fuel)) {
        return false;
      }

      if (
        filters.chauffeured !== null &&
        car.chauffeured !== filters.chauffeured
      ) {
        return false;
      }
      return true;
    });
  }, [filters, initialCars, bookedIds]);

  const hiddenByDates = fromParam ? bookedIds.size : 0;
  const activeCategory =
    filters.carType.length === 1
      ? filters.carType[0]
      : filters.carType.length === 0
        ? null
        : "multi";

  return (
    <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
      <BackToHome className="mb-7" />

      <div className="mb-8">
        <h2 className="text-4xl font-bold text-foreground mb-2">
          Browse Our Fleet
        </h2>
        <p className="text-muted-foreground">
          Choose from {initialCars.length} premium vehicles for your next
          journey
        </p>
      </div>

      <div className="flex flex-col gap-8">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Vehicle category"
        >
          {QUICK_CATEGORIES.map((cat) => {
            const active =
              cat.value === null
                ? activeCategory === null
                : activeCategory === cat.value;
            return (
              <button
                key={cat.label}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  updateFilters({
                    ...filters,
                    carType: cat.value === null ? [] : [cat.value],
                  })
                }
                className={cn(
                  "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  active
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-card text-foreground/85 hover:border-accent/50 hover:text-accent",
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="w-full">
          <CarFilters value={filters} onChange={updateFilters} />
        </div>

        <div className="w-full">
          {filteredCars.length > 0 ? (
            <>
              <div className="mb-4 flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Showing {filteredCars.length} of {initialCars.length} vehicles
                  {hiddenByDates > 0 && fromParam
                    ? ` · ${hiddenByDates} already booked for your dates`
                    : ""}
                </span>
                {(pickupLocationParam || dropoffLocationParam || fromParam) && (
                  <span className="text-xs">
                    {pickupLocationParam && `Pickup: ${pickupLocationParam}`}
                    {pickupLocationParam && dropoffLocationParam && " · "}
                    {dropoffLocationParam &&
                      `Drop-off: ${dropoffLocationParam}`}
                    {(pickupLocationParam || dropoffLocationParam) &&
                      fromParam &&
                      " · "}
                    {fromParam &&
                      `${new Date(fromParam).toLocaleDateString("en-KE")}${
                        toParam
                          ? ` – ${new Date(toParam).toLocaleDateString("en-KE")}`
                          : ""
                      }`}
                  </span>
                )}
              </div>
              <motion.div
                layout
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {filteredCars.map((car, index) => (
                    <motion.div
                      key={car.id}
                      layout
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <CarCard
                        car={car}
                        days={days}
                        index={index}
                        rentalSearch={{
                          pickupDate: fromParam,
                          returnDate: toParam,
                          pickupLocation: pickupLocationParam,
                          returnLocation: dropoffLocationParam,
                        }}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            </>
          ) : (
            <EmptyState
              icon={CarIcon}
              title="No Vehicles Found"
              description={
                fromParam
                  ? "No cars match these filters for your dates. Try other dates or clear a filter."
                  : "Try adjusting your filters to find the perfect car for your journey."
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
