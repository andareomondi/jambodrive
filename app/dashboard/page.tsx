import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getProfileById } from "@/lib/services/profile";
import {
  getUserAirportPickups,
  getUserBookings,
} from "@/lib/services/bookings";
import { getUserWeddingEventRequests } from "@/lib/actions/wedding-events";
import { getUserTourRequests } from "@/lib/services/tours";
import { getCustomerShopOrders } from "@/lib/services/shop";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import type { Metadata } from "next";
import { BackToHome } from "@/components/layout/back-to-home";
import { MyTripReviews } from "@/components/reviews/my-trip-reviews";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Dashboard",
  description:
    "Manage your profile, car hire bookings, airport pickups, wedding transport enquiries, tours and shop orders.",
  robots: { index: false, follow: false },
};

async function DashboardContent() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/auth/login");
  }

  const [profile, bookings, airportPickups, weddingEventResult, tourResult, shopResult] =
    await Promise.all([
      getProfileById(user.id),
      getUserBookings(user.id),
      getUserAirportPickups(user.id),
      getUserWeddingEventRequests(user.id).then(
        (requests) => ({ requests, error: false as const }),
        (loadError: unknown) => {
          console.error(
            "[DashboardPage] could not load wedding event enquiries:",
            loadError,
          );
          return { requests: [], error: true as const };
        },
      ),
      getUserTourRequests().then(
        (requests) => ({ requests, error: false as const }),
        (loadError: unknown) => {
          console.error("[DashboardPage] could not load tour requests:", loadError);
          return { requests: [], error: true as const };
        },
      ),
      getCustomerShopOrders().then(
        (orders) => ({ orders, error: false as const }),
        (loadError: unknown) => {
          console.error("[DashboardPage] could not load shop orders:", loadError);
          return { orders: [], error: true as const };
        },
      ),
    ]);

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
      </div>
      <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
        <Link href="/dashboard/partner" className="inline-flex rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">
          Car partner dashboard
        </Link>
      </div>
      <DashboardClient
        profile={profile}
        bookings={bookings}
        airportPickups={airportPickups}
        weddingEventRequests={weddingEventResult.requests}
        weddingEventLoadError={
          weddingEventResult.error
            ? "Wedding enquiries could not be loaded. Please try again later."
            : undefined
        }
        tourRequests={tourResult.requests}
        tourLoadError={
          tourResult.error ? "Tour requests could not be loaded. Please try again later." : undefined
        }
        shopOrders={shopResult.orders}
        shopLoadError={
          shopResult.error ? "Shop orders could not be loaded. Please try again later." : undefined
        }
      />
      <MyTripReviews />
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
