"use client";

import { useState, useMemo } from "react";
import { CarCard } from "@/components/cars/car-card";
import { CarFilters, FilterState } from "@/components/cars/car-filters";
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
  searchParams: { [key: string]: string | string[] | undefined };
}

export function FilterableCarGrid({
  initialCars,
  searchParams,
}: FilterableCarGridProps) {
  const typeParam =
    typeof searchParams.type === "string" ? searchParams.type : undefined;
  const fromParam =
    typeof searchParams.from === "string" ? searchParams.from : undefined;
  const toParam =
    typeof searchParams.to === "string" ? searchParams.to : undefined;
  const pickupLocationParam =
    typeof searchParams.pickup_location === "string"
      ? searchParams.pickup_location
      : undefined;
  const dropoffLocationParam =
    typeof searchParams.dropoff_location === "string"
      ? searchParams.dropoff_location
      : undefined;
  const serviceParam =
    typeof searchParams.service === "string" ? searchParams.service : undefined;

  const [filters, setFilters] = useState<FilterState>({
    priceMin: 0,
    priceMax: 100000,
    carType: typeParam ? [typeParam.toLowerCase()] : [],
    transmission: [],
    fuel: [],
    search: "",
    chauffeured:
      serviceParam === "chauffeured"
        ? true
        : serviceParam === "self-chauffeured"
          ? false
          : null,
  });

  const days = useMemo(() => {
    if (!fromParam || !toParam) return 1;
    const diffTime = Math.abs(
      new Date(toParam).getTime() - new Date(fromParam).getTime(),
    );
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
  }, [fromParam, toParam]);

  const filteredCars = useMemo(() => {
    return initialCars.filter((car) => {
      if (
        filters.search &&
        !car.name.toLowerCase().includes(filters.search.toLowerCase()) &&
        !car.model.toLowerCase().includes(filters.search.toLowerCase())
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
  }, [filters, initialCars]);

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
                ? filters.carType.length === 0
                : filters.carType.length === 1 &&
                  filters.carType[0] === cat.value;
            return (
              <button
                key={cat.label}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    carType: cat.value === null ? [] : [cat.value],
                  }))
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
          <CarFilters onFilterChange={setFilters} />
        </div>

        <div className="w-full">
          {filteredCars.length > 0 ? (
            <>
              <div className="mb-4 flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Showing {filteredCars.length} of {initialCars.length} vehicles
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
              description="Try adjusting your filters to find the perfect car for your journey."
            />
          )}
        </div>
      </div>
    </div>
  );
}
