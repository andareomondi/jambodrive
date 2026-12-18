import { Suspense } from "react";
import { getAvailableCars, getUnavailableCarIds } from "@/lib/services/cars";
import { FilterableCarGrid } from "@/components/cars/filterable-car-grid";
import { Card } from "@/components/ui/card";
import { Metadata } from "next";
import { Car } from "@/types";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { CarsLanding } from "@/components/services/landings";

export const revalidate = 900; // Keep ISR enabled for fast edge delivery

export const metadata: Metadata = {
  title: "Affordable Car Hire Fleet in Nairobi",
  description:
    "Browse cars for hire in Nairobi, Kenya. Compare available economy, compact, executive, SUV and premium vehicles, check daily rates and book online.",
  alternates: {
    canonical: surfaceUrl("cars"),
  },
  openGraph: {
    title: "Cars for Hire in Nairobi | Cosmara",
    description:
      "Compare available rental cars and daily rates in Nairobi, Kenya, from economy vehicles to SUVs and premium cars.",
    url: surfaceUrl("cars"),
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Cars for Hire in Nairobi | Cosmara",
    description: "Compare available rental cars and rates in Nairobi, Kenya.",
  },
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// ⚡ Sleek Shimmer Skeleton Placeholder Grid matching the CarCard layout
function CarCatalogSkeletonGrid() {
  return (
    <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
      {/* Header Skeleton */}
      <div className="mb-8 space-y-2 animate-pulse">
        <div className="h-10 w-64 bg-muted rounded-xl" />
        <div className="h-4 w-48 bg-muted/70 rounded-lg" />
      </div>

      {/* Filter Bar Skeleton */}
      <div className="flex gap-3 mb-8 animate-pulse">
        <div className="h-10 flex-1 bg-muted rounded-xl" />
        <div className="h-10 w-24 bg-muted rounded-xl" />
      </div>

      {/* Grid Skeletons */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card
            key={i}
            className="relative overflow-hidden h-[400px] flex flex-col justify-between bg-card/60 border-border/60 rounded-2xl p-4 animate-pulse"
          >
            {/* Image Skeleton */}
            <div className="w-full h-56 bg-muted rounded-xl" />

            {/* Details Skeleton */}
            <div className="space-y-3 py-3">
              <div className="flex justify-between items-center">
                <div className="h-5 w-32 bg-muted rounded-md" />
                <div className="h-3 w-16 bg-muted rounded-md" />
              </div>
              <div className="h-3 w-24 bg-muted/70 rounded-md" />

              <div className="flex items-center gap-3 pt-2 border-t border-border/40">
                <div className="h-3 w-16 bg-muted/60 rounded-md" />
                <div className="h-3 w-16 bg-muted/60 rounded-md" />
              </div>
            </div>

            {/* Bottom CTA Skeleton */}
            <div className="flex items-center justify-between pt-3 border-t border-border/40">
              <div className="h-5 w-24 bg-muted rounded-md" />
              <div className="h-10 w-full max-w-[120px] bg-muted rounded-xl" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function FleetContent({ searchParams }: { searchParams: SearchParams }) {
  const resolvedSearchParams = await searchParams;
  let initialCars: Car[] = [];
  let unavailableCarIds: string[] = [];

  try {
    initialCars = await getAvailableCars();
  } catch (error) {
    console.error("Error fetching fleet on server:", error);
  }

  // Availability only applies once the visitor has picked a pickup date.
  // A missing return date is treated as a one-day rental.
  const from =
    typeof resolvedSearchParams.from === "string"
      ? resolvedSearchParams.from
      : undefined;
  const toRaw =
    typeof resolvedSearchParams.to === "string"
      ? resolvedSearchParams.to
      : undefined;
  if (from && DATE_PATTERN.test(from)) {
    const to =
      toRaw && DATE_PATTERN.test(toRaw) && toRaw > from
        ? toRaw
        : addDays(from, 1);
    unavailableCarIds = await getUnavailableCarIds(from, to);
  }

  return (
    <FilterableCarGrid
      initialCars={initialCars}
      unavailableCarIds={unavailableCarIds}
      searchParams={resolvedSearchParams}
    />
  );
}

/** The landing shows on a plain visit. Arriving with search or filter params means the visitor wants the fleet. */
async function CarsLandingGate({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  if (Object.keys(params).length > 0) return null;
  return <CarsLanding />;
}

export default function CarsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Suspense fallback={null}>
        <CarsLandingGate searchParams={searchParams} />
      </Suspense>
      <div id="book" className="flex flex-1 scroll-mt-16 flex-col">
        <Suspense fallback={<CarCatalogSkeletonGrid />}>
          <FleetContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
