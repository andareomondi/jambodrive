"use client";

import { useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Filter, RotateCcw, Search, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export interface FilterState {
  priceMin: number;
  priceMax: number;
  carType: string[];
  transmission: string[];
  fuel: string[];
  search: string;
  chauffeured: boolean | null;
}

export const DEFAULT_FILTERS: FilterState = {
  priceMin: 0,
  priceMax: 100000,
  carType: [],
  transmission: [],
  fuel: [],
  search: "",
  chauffeured: null,
};

interface CarFiltersProps {
  /** Filter state is owned by the parent so the category chips and this panel always agree. */
  value: FilterState;
  onChange: (next: FilterState) => void;
}

const CAR_TYPES = [
  "economy",
  "compact",
  "executive",
  "suv",
  "ssuv",
  "vans",
  "trucks",
];
const TRANSMISSIONS = ["manual", "automatic"];
const FUELS = ["petrol", "diesel", "hybrid", "electric"];

const formatLabel = (val: string) => {
  if (val === "ssuv") return "Luxury SUV";
  return val.charAt(0).toUpperCase() + val.slice(1);
};

function FilterPill({
  label,
  isSelected,
  onClick,
}: {
  label: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className={cn(
        "px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 border",
        isSelected
          ? "bg-accent text-accent-foreground border-accent shadow-none"
          : "bg-background text-muted-foreground border-border/80 hover:border-border hover:bg-secondary/50",
      )}
    >
      {formatLabel(label)}
    </button>
  );
}

export function CarFilters({ value, onChange }: CarFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const filters = value;

  const toggleArray = (
    key: "carType" | "transmission" | "fuel",
    option: string,
  ) => {
    const current = filters[key];
    onChange({
      ...filters,
      [key]: current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option],
    });
  };

  const handleReset = () => {
    onChange(DEFAULT_FILTERS);
    setIsOpen(false);
  };

  const activeFilterCount =
    filters.carType.length +
    filters.transmission.length +
    filters.fuel.length +
    (filters.priceMin > 0 || filters.priceMax < 100000 ? 1 : 0) +
    (filters.chauffeured === null ? 0 : 1);

  return (
    <div className="w-full">
      {/* Search & toggle bar */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or model..."
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            className="pl-10 h-10 rounded-xl bg-background border-border/80 text-sm shadow-none focus-visible:ring-1 focus-visible:ring-accent"
          />
        </div>
        <Button
          variant={isOpen ? "default" : "outline"}
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          className={cn(
            "h-10 px-4 rounded-xl gap-2 flex shrink-0 text-xs font-semibold shadow-none",
            isOpen
              ? "bg-accent text-accent-foreground hover:bg-accent/90"
              : "border-border/80 text-foreground",
          )}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <motion.span
              key={activeFilterCount}
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 460, damping: 28 }}
              className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-foreground text-[10px] font-bold text-background"
            >
              {activeFilterCount}
            </motion.span>
          )}
        </Button>
      </div>

      {/* Expanded filter panel */}
      <div
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          isOpen
            ? "grid-rows-[1fr] opacity-100 mb-8"
            : "grid-rows-[0fr] opacity-0 overflow-hidden",
        )}
      >
        <Card className="min-h-0 p-5 sm:p-6 rounded-2xl border border-border/60 shadow-sm bg-card/60 backdrop-blur-md">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/50">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                Filter fleet
              </h3>
              <p className="text-xs text-muted-foreground">
                Narrow down by category, price and driver
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="text-xs text-muted-foreground hover:text-foreground h-8 px-2.5"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Reset all
            </Button>
          </div>

          <div className="space-y-6">
            {/* Price range */}
            <div className="space-y-3">
              <div className="flex justify-between items-center text-xs">
                <Label className="font-semibold text-foreground">
                  Price per day
                </Label>
                <span className="font-semibold text-accent">
                  Ksh {filters.priceMin.toLocaleString()} – Ksh{" "}
                  {filters.priceMax.toLocaleString()}
                </span>
              </div>

              <Slider.Root
                min={0}
                max={100000}
                step={1000}
                value={[filters.priceMin, filters.priceMax]}
                onValueChange={(vals) =>
                  onChange({ ...filters, priceMin: vals[0], priceMax: vals[1] })
                }
                className="relative flex w-full touch-none select-none items-center py-3"
              >
                <Slider.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-secondary">
                  <Slider.Range className="absolute h-full bg-accent" />
                </Slider.Track>
                <Slider.Thumb
                  aria-label="Minimum price"
                  className="block h-4 w-4 rounded-full border-2 border-accent bg-background shadow-xs transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
                <Slider.Thumb
                  aria-label="Maximum price"
                  className="block h-4 w-4 rounded-full border-2 border-accent bg-background shadow-xs transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </Slider.Root>
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Vehicle category
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {CAR_TYPES.map((option) => (
                  <FilterPill
                    key={option}
                    label={option}
                    isSelected={filters.carType.includes(option)}
                    onClick={() => toggleArray("carType", option)}
                  />
                ))}
              </div>
            </div>

            {/* Driver */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Driver
              </Label>
              <div className="flex gap-1.5">
                <FilterPill
                  label="Chauffeured"
                  isSelected={filters.chauffeured === true}
                  onClick={() =>
                    onChange({
                      ...filters,
                      chauffeured: filters.chauffeured === true ? null : true,
                    })
                  }
                />
                <FilterPill
                  label="Self-Drive"
                  isSelected={filters.chauffeured === false}
                  onClick={() =>
                    onChange({
                      ...filters,
                      chauffeured: filters.chauffeured === false ? null : false,
                    })
                  }
                />
              </div>
            </div>

            {/* Less common filters sit behind a disclosure */}
            <div>
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                aria-expanded={showMore}
                className="flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
              >
                More filters
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    showMore && "rotate-180",
                  )}
                />
              </button>

              {showMore && (
                <div className="mt-4 space-y-6">
                  {[
                    {
                      label: "Transmission",
                      key: "transmission" as const,
                      options: TRANSMISSIONS,
                    },
                    {
                      label: "Fuel type",
                      key: "fuel" as const,
                      options: FUELS,
                    },
                  ].map((group) => (
                    <div key={group.key} className="space-y-2">
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        {group.label}
                      </Label>
                      <div className="flex flex-wrap gap-1.5">
                        {group.options.map((option) => (
                          <FilterPill
                            key={option}
                            label={option}
                            isSelected={filters[group.key].includes(option)}
                            onClick={() => toggleArray(group.key, option)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-border/50 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-9 rounded-lg border-border/80"
              onClick={handleReset}
            >
              Clear
            </Button>
            <Button
              size="sm"
              className="text-xs h-9 rounded-lg bg-accent text-accent-foreground hover:bg-accent/90 font-semibold px-4"
              onClick={() => setIsOpen(false)}
            >
              <Check className="w-3.5 h-3.5 mr-1.5" />
              Show cars
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
