import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getMyPartnerState } from "@/lib/services/partner";
import { PartnerWizard } from "@/components/partner/partner-wizard";
import { BackToHome } from "@/components/layout/back-to-home";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Become a Car Partner",
  description: "Offer your car to Cosmara for hire and earn a daily payout.",
  robots: { index: false, follow: false },
};

export default async function PartnerApplyPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login?returnUrl=/dashboard/partner/apply");

  const state = await getMyPartnerState(supabase, user.id);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <BackToHome />
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">Become a car partner</h1>
        <p className="text-muted-foreground">
          Tell us about you and the car(s) you want to offer. Our team reviews every request before any car is listed for hire.
        </p>
      </header>
      <PartnerWizard initialState={state} userId={user.id} accountEmail={user.email ?? ""} />
    </main>
  );
}
