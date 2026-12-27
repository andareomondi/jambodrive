import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAllCarsForStaff } from "@/lib/services/cars";
import { getBookings } from "@/lib/services/bookings";
import { getProfiles } from "@/lib/services/profile";
import { getGalleryEvents } from "@/lib/services/gallery";
import { getAdminWeddingEventRequests } from "@/lib/actions/wedding-events";
import { getAdminTourData } from "@/lib/actions/tours";
import { getAdminAirportPickupData } from "@/lib/actions/airport-pickups";
import { getShopProducts } from "@/lib/services/shop";
import { getAdminPartnerApplications } from "@/lib/actions/partner";
import { PartnerApplicationsSection } from "@/components/admin/partner-applications-section";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import type { Metadata } from "next";
import { BackToHome } from "@/components/layout/back-to-home";
import { ReviewModeration } from "@/components/reviews/review-moderation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description: "Manage fleet, users, and bookings for Cosmara Car Hire.",
  robots: { index: false, follow: false },
};

async function AdminContent() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) redirect("/auth/login");

  // Role check server-side — no client-side flash
  const { data: profileData } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  // Schema uses "super_admin" not "admin"
  if (profileData?.role !== "super_admin") redirect("/");

  const partnerResult = await getAdminPartnerApplications();

  const [
    cars,
    bookings,
    profiles,
    galleryEvents,
    weddingEventRequests,
    tourData,
    airportData,
    shopProducts,
  ] = await Promise.all([
    getAllCarsForStaff(),
    getBookings(),
    getProfiles(),
    getGalleryEvents().catch(() => []),
    getAdminWeddingEventRequests().catch((loadError: unknown) => {
      console.error(
        "[AdminPage] could not load wedding event enquiries:",
        loadError,
      );
      return null;
    }),
    getAdminTourData().catch((loadError: unknown) => {
      console.error("[AdminPage] could not load tours:", loadError);
      return null;
    }),
    getAdminAirportPickupData().catch((loadError: unknown) => {
      console.error("[AdminPage] could not load airport pickups:", loadError);
      return null;
    }),
    getShopProducts().catch((loadError: unknown) => {
      console.error("[AdminPage] could not load shop products:", loadError);
      return [];
    }),
  ]);

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
      </div>
      <ReviewModeration />
      <PartnerApplicationsSection
        applications={partnerResult.ok ? partnerResult.data : []}
        loadError={partnerResult.ok ? undefined : "Partner applications could not be loaded. Run the partner_car_hire migration, then refresh."}
      />
      <AdminDashboardClient
        initialCars={cars}
        initialBookings={bookings}
        initialProfiles={profiles}
        initialGalleryEvents={galleryEvents}
        initialWeddingEventRequests={weddingEventRequests ?? []}
        weddingEventLoadError={
          weddingEventRequests === null
            ? "Wedding enquiries could not be loaded. Confirm wedding_events.sql has been run in Supabase, then refresh."
            : undefined
        }
        initialAirportPickups={airportData?.pickups ?? []}
        initialTours={tourData?.tours ?? []}
        shopProductCount={shopProducts.length}
        initialTourRequests={tourData?.requests ?? []}
        tourLoadError={
          tourData === null
            ? "Tours could not be loaded. Run supabase/migrations/20261201000000_tours.sql in Supabase, then refresh."
            : undefined
        }
      />
    </>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
