import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/session";
import { getMyPartnerState, getPartnerBookings, getPartnerOwnedCars } from "@/lib/services/partner";
import { PartnerDashboard } from "@/components/partner/partner-dashboard";
import { BackToHome } from "@/components/layout/back-to-home";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Partner Dashboard",
  description: "Track the cars you offer to Cosmara and the bookings made on them.",
  robots: { index: false, follow: false },
};

export default async function PartnerDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?returnUrl=/dashboard/partner");

  const [state, cars, bookings] = await Promise.all([
    getMyPartnerState(),
    getPartnerOwnedCars(),
    getPartnerBookings(),
  ]);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <BackToHome />
      <header>
        <h1 className="text-3xl font-semibold">Partner dashboard</h1>
      </header>
      <PartnerDashboard application={state.application} cars={cars} bookings={bookings} />
    </main>
  );
}
