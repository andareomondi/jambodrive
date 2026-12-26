import type { SupabaseClient } from "@supabase/supabase-js";
import { partnerForCar, profileContact } from "@/lib/email/contact";
import { notifyEvent, type Facts } from "@/lib/email/parties";
import { createAdminClient } from "@/lib/payments-admin";

export interface BookingLike {
  id: string;
  car_id: string | null;
  profile_id: string | null;
  pickup_date: string;
  return_date: string;
  pickup_location: string;
  return_location: string;
  days: number | null;
  total_price: number | string | null;
  status?: string | null;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });

/** Customer, partner (if the car has one) and team copy for a change to one booking. */
export async function notifyBookingChange(args: {
  key: string;
  event: string;
  subject: string;
  message: string;
  booking: BookingLike;
  extraFacts?: Facts;
}): Promise<void> {
  const { booking } = args;
  const car = booking.car_id
    ? (await createAdminClient().from("cars").select("name, model, partner_payout_per_day").eq("id", booking.car_id).maybeSingle()).data
    : null;
  const carName = `${car?.name ?? ""} ${car?.model ?? ""}`.trim() || "Car";
  const days = booking.days ?? 1;
  const partner = await partnerForCar(booking.car_id);

  await notifyEvent({
    key: args.key,
    event: args.event,
    subject: args.subject,
    message: args.message,
    facts: [
      ["Car", carName],
      ["Status", booking.status ?? "—"],
      ["Pickup", `${fmt(booking.pickup_date)} at ${booking.pickup_location}`],
      ["Return", `${fmt(booking.return_date)} at ${booking.return_location}`],
      ["Days", String(days)],
      ["Total", `KSh ${Math.round(Number(booking.total_price ?? 0)).toLocaleString("en-KE")}`],
      ...(args.extraFacts ?? []),
    ],
    customer: await profileContact(booking.profile_id),
    partner,
    partnerFacts: partner
      ? [
          ["Renter details", "Not shared with partners"],
          ["Your estimated payout", `KSh ${Math.round(Number(car?.partner_payout_per_day ?? 0) * days).toLocaleString("en-KE")}`],
        ]
      : undefined,
  });
}

/** Tells the customer, the partner if any, and the team that a payment failed. Never throws. */
export async function notifyPaymentFailed(
  admin: SupabaseClient,
  kind: string,
  id: string,
  reason: string,
  table: string,
): Promise<void> {
  try {
    const { data: row } = await admin.from(table).select("*").eq("id", id).maybeSingle();
    if (!row) return;
    const ownerId = (row as { profile_id?: string | null; customer_id?: string | null }).profile_id ??
      (row as { customer_id?: string | null }).customer_id ?? null;
    const label = kind.charAt(0).toUpperCase() + kind.slice(1);
    await notifyEvent({
      key: `payment-failed:${kind}:${id}`,
      event: `${label} payment failed`,
      subject: `Your payment did not go through — ${id.slice(0, 8).toUpperCase()}`,
      message: "We could not confirm your payment. Please try again, or contact us if you need help.",
      facts: [["Reason", reason]],
      customer: await profileContact(ownerId),
    });
  } catch (error) {
    console.error(`[notify] payment failure email for ${kind} ${id} failed:`, error);
  }
}
