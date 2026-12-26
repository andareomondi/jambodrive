"use server";

import { notifyBookingChange } from "@/lib/email/booking-events";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { initiatePayment } from "@/lib/payments";
import { lateReturnFee } from "@/lib/domain/late-fee";

/** Largest damage fee a facilitator may enter, in shillings. */
const MAX_DAMAGE_FEE = 10_000_000;
const MAX_NOTES_LENGTH = 5000;

async function requireFacilitatorAccess(): Promise<SupabaseClient> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) throw new Error("Please sign in to continue.");

  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (error || !profile || !["facilitator", "super_admin"].includes(profile.role)) {
    throw new Error("You are not authorized to process vehicle returns.");
  }
  return supabase;
}

function invalidReturnInput(bookingId: string, carId: string, notes: string, damageFee: number): string | null {
  if (!bookingId || !carId) return "Invalid return details.";
  if (typeof notes !== "string" || notes.length > MAX_NOTES_LENGTH) return "Invalid return details.";
  if (!Number.isSafeInteger(damageFee) || damageFee < 0 || damageFee > MAX_DAMAGE_FEE) {
    return "Invalid return details.";
  }
  return null;
}

interface ReturnBooking {
  id: string;
  car_id: string | null;
  status: string;
  return_date: string;
  additional_fee_status: string | null;
  cars: { price: number } | { price: number }[] | null;
}

/** Loads a booking that can be returned, and works out its late fee on the server. */
async function loadReturnBooking(supabase: SupabaseClient, bookingId: string, carId: string) {
  const { data, error } = await supabase
    .from("bookings")
    .select("id, car_id, status, return_date, additional_fee_status, cars(price)")
    .eq("id", bookingId)
    .maybeSingle();
  if (error || !data) return { error: "Booking could not be found." } as const;

  const booking = data as unknown as ReturnBooking;
  if (booking.status !== "confirmed" || booking.car_id !== carId) {
    return { error: "This booking is not eligible for return processing." } as const;
  }

  const car = Array.isArray(booking.cars) ? booking.cars[0] : booking.cars;
  const late = lateReturnFee(booking.return_date, Number(car?.price ?? 0));
  return { booking, lateFee: late.fee, daysLate: late.daysLate } as const;
}

/**
 * Completes a return that has no fee. A return with a late or damage fee cannot be
 * completed here: it completes only when its fee payment is confirmed.
 */
export async function processCarReturn(
  bookingId: string,
  carId: string,
  notes: string,
  damageFee: number,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await requireFacilitatorAccess();

  const invalid = invalidReturnInput(bookingId, carId, notes, damageFee);
  if (invalid) return { success: false, error: invalid };

  const loaded = await loadReturnBooking(supabase, bookingId, carId);
  if ("error" in loaded) return { success: false, error: loaded.error };
  if (loaded.lateFee + damageFee > 0) {
    return { success: false, error: `Ksh ${loaded.lateFee + damageFee} is due. Collect it before completing the return.` };
  }

  const { data: updated, error: bookingError } = await supabase
    .from("bookings")
    .update({ status: "completed", notes })
    .eq("id", bookingId)
    .eq("car_id", carId)
    .eq("status", "confirmed")
    .select("id, profile_id, car_id, pickup_date, return_date, pickup_location, return_location, days, total_price")
    .maybeSingle();
  if (bookingError || !updated) {
    console.error("[processCarReturn] booking update failed:", bookingError);
    return { success: false, error: bookingError?.message ?? "This return has already been processed." };
  }

  const { error: carError } = await supabase.from("cars").update({ available: true }).eq("id", carId);
  if (carError) {
    console.error("[processCarReturn] car update failed:", carError);
    return { success: false, error: carError.message };
  }
  await notifyBookingChange({
    key: `booking-returned:${bookingId}`,
    event: "Car returned",
    subject: "Your car return is complete",
    message: "Thank you for returning your car. Your booking is now complete.",
    booking: { ...updated, status: "completed" },
    extraFacts: damageFee > 0 ? [["Damage fee", `KSh ${damageFee}`]] : undefined,
  });
  return { success: true };
}

/**
 * Starts the Paystack checkout for a return's fee. The inspection notes are saved
 * now, so that when the payment is confirmed (by the webhook, even if the staff
 * member's screen has closed) the return completes with them.
 */
export async function initiateFacilitatorCharge(
  bookingId: string,
  carId: string,
  notes: string,
  damageFee: number,
): Promise<{ success: boolean; authorizationUrl?: string; error?: string }> {
  const supabase = await requireFacilitatorAccess();

  const invalid = invalidReturnInput(bookingId, carId, notes, damageFee);
  if (invalid) return { success: false, error: invalid };

  const loaded = await loadReturnBooking(supabase, bookingId, carId);
  if ("error" in loaded) return { success: false, error: loaded.error };
  if (loaded.booking.additional_fee_status === "confirmed") {
    return { success: false, error: "The fee for this return has already been paid." };
  }

  const total = loaded.lateFee + damageFee;
  if (total <= 0) return { success: false, error: "No fee is due. Complete the return instead." };

  const { error: notesError } = await supabase
    .from("bookings")
    .update({ notes })
    .eq("id", bookingId)
    .eq("status", "confirmed");
  if (notesError) return { success: false, error: "Could not save the inspection. Try again." };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const reply = await initiatePayment({
    kind: "facilitator",
    id: bookingId,
    amountKes: total,
    actorId: user?.id ?? null,
  });
  if (reply.httpStatus === 200 && reply.body.success && reply.body.authorizationUrl) {
    return { success: true, authorizationUrl: reply.body.authorizationUrl };
  }
  return { success: false, error: reply.body.error ?? "Could not start the payment." };
}
