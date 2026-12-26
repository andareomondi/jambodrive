"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { partnerForCar, profileContact } from "@/lib/email/contact";
import { notifyEvent } from "@/lib/email/parties";
import { createAdminClient } from "@/lib/payments-admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Notifies the customer, the car's partner (if any) and the team that a booking was created.
 * Pay-now and pay-later bookings both count. The caller must own the booking. The partner's
 * payout is shown only to the partner and the team; the customer never sees it.
 */
export async function notifyBookingCreated(bookingId: string): Promise<ActionResult<null>> {
  return runAction("notifyBookingCreated", async () => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new ActionError("unauthenticated", "Please sign in to continue.");

    const { data: booking } = await supabase
      .from("bookings")
      .select("id, car_id, profile_id, pickup_date, return_date, pickup_location, return_location, days, total_price, notes")
      .eq("id", bookingId)
      .maybeSingle();
    if (!booking || booking.profile_id !== user.id || !booking.car_id) return null;

    const { data: car } = await createAdminClient()
      .from("cars")
      .select("name, model, partner_payout_per_day")
      .eq("id", booking.car_id)
      .maybeSingle();

    const days = booking.days ?? 1;
    const mode = (booking.notes ?? "").startsWith("Mode: Pay Now") ? "Pay now" : "Pay later (in person)";
    const carName = `${car?.name ?? ""} ${car?.model ?? ""}`.trim() || "Car";
    const fmt = (iso: string) =>
      new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });

    const facts: [string, string][] = [
      ["Car", carName],
      ["Payment", mode],
      ["Pickup", `${fmt(booking.pickup_date)} at ${booking.pickup_location}`],
      ["Return", `${fmt(booking.return_date)} at ${booking.return_location}`],
      ["Days", String(days)],
      ["Total", `KSh ${Math.round(Number(booking.total_price ?? 0)).toLocaleString("en-KE")}`],
    ];

    const partner = await partnerForCar(booking.car_id);
    const payout = Math.round(Number(car?.partner_payout_per_day ?? 0) * days);

    await notifyEvent({
      key: `booking-created:${booking.id}`,
      event: "Booking created",
      subject: `Your booking is received — ${carName}`,
      message: "Thank you for booking with Cosmara. We will confirm your booking shortly.",
      facts,
      customer: await profileContact(booking.profile_id),
      partner,
      partnerFacts: partner
        ? [
            ["Renter details", "Not shared with partners"],
            ["Your estimated payout", `KSh ${payout.toLocaleString("en-KE")}`],
          ]
        : undefined,
    });
    return null;
  });
}
