"use client";

import { useState, useMemo } from "react";
import { CarCard } from "@/components/cars/car-card";
import { CarFilters, FilterState } from "@/components/cars/car-filters";
import { EmptyState } from "@/components/common/empty-state";
import { AnimatePresence, motion } from "framer-motion";
import { Car as CarIcon } from "lucide-react";
import type { Car } from "@/types";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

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
      <Link
        href="/"
        className="mb-7 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/60 px-4 py-2 text-xs font-semibold text-muted-foreground backdrop-blur transition-colors hover:border-accent/40 hover:text-accent"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </Link>

      <div className="mb-8">
        <h1 className="text-4xl font-bold text-foreground mb-2">
          Browse Our Fleet
        </h1>
        <p className="text-muted-foreground">
          Choose from {initialCars.length} premium vehicles for your next
          journey
        </p>
      </div>

      <div className="flex flex-col gap-8">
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
