import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getStaffAirportPickups } from "@/lib/services/airport-pickups";
import { FacilitatorClient } from "@/components/facilitator/facilitator-client";
import type { Metadata } from "next";
import { BackToHome } from "@/components/layout/back-to-home";
import { ReviewModeration } from "@/components/reviews/review-moderation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Facilitator Dashboard",
  description: "Perform vehicle inspections and process car returns.",
  robots: { index: false, follow: false },
};

async function FacilitatorContent() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login");

  const { data: profileData } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profileData?.role;

  // super_admin can also access the facilitator view
  if (role !== "facilitator" && role !== "super_admin") redirect("/");

  const [bookingsResult, pickupsResult] = await Promise.all([
    supabase
      .from("bookings")
      .select("*, cars(name, image, price), profiles(full_name, email, phone)")
      .eq("status", "confirmed")
      .order("return_date", { ascending: true }),
    getStaffAirportPickups().then(
      (all) => ({
        data: all
          .filter(
            (p) =>
              p.payment_status === "paid" &&
              ["requested", "accepted", "in_progress"].includes(p.status),
          )
          .sort((a, b) => a.arrival_at.localeCompare(b.arrival_at)),
        error: null,
      }),
      (loadError: unknown) => ({ data: null, error: loadError }),
    ),
  ]);

  if (bookingsResult.error) {
    console.error(
      "[FacilitatorPage] bookings fetch failed:",
      bookingsResult.error,
    );
  }
  if (pickupsResult.error) {
    console.error(
      "[FacilitatorPage] airport pickups fetch failed:",
      pickupsResult.error,
    );
  }

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
      </div>
      <ReviewModeration />
      <FacilitatorClient
        initialBookings={bookingsResult.data ?? []}
        initialAirportPickups={pickupsResult.data ?? []}
        isSuperAdmin={role === "super_admin"}
      />
    </>
  );
}

export default function FacilitatorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <FacilitatorContent />
    </Suspense>
  );
}
