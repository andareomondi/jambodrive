"use server";

// ============================================================
// lib/actions/facilitator.ts
// Server actions for the facilitator dashboard.
// Uses createClient() per call — never a global supabase instance.
// ============================================================

import { createClient } from "@/lib/supabase/server";
import { initiatePayment } from "@/lib/payments";

async function requireFacilitatorAccess() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) throw new Error("Please sign in to continue.");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile || !["facilitator", "super_admin"].includes(profile.role)) {
    throw new Error("You are not authorized to process vehicle returns.");
  }

  return supabase;
}

// ── Car return ────────────────────────────────────────────────────────────────

export async function processCarReturn(
  bookingId: string,
  carId: string,
  notes: string,
  damageFee: number,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await requireFacilitatorAccess();

  if (
    !bookingId ||
    !carId ||
    typeof notes !== "string" ||
    notes.length > 5000 ||
    !Number.isSafeInteger(damageFee) ||
    damageFee < 0
  ) {
    return { success: false, error: "Invalid return details." };
  }

  const { data: booking, error: lookupError } = await supabase
    .from("bookings")
    .select("car_id, status")
    .eq("id", bookingId)
    .single();

  if (lookupError || !booking) {
    return { success: false, error: "Booking could not be found." };
  }
  if (booking.status !== "confirmed" || booking.car_id !== carId) {
    return { success: false, error: "This booking is not eligible for return processing." };
  }

  const { data: updatedBooking, error: bookingError } = await supabase
    .from("bookings")
    .update({
      status: "completed",
      notes,
      ...(damageFee > 0 && { additional_fee_amount: damageFee }),
    })
    .eq("id", bookingId)
    .eq("car_id", carId)
    .eq("status", "confirmed")
    .select("id")
    .maybeSingle();

  if (bookingError || !updatedBooking) {
    console.error("[processCarReturn] booking update failed:", bookingError);
    return {
      success: false,
      error: bookingError?.message ?? "Booking has already been processed.",
    };
  }

  const { error: carError } = await supabase
    .from("cars")
    .update({ available: true })
    .eq("id", carId);

  if (carError) {
    console.error("[processCarReturn] car update failed:", carError);
    return { success: false, error: carError.message };
  }

  return { success: true };
}

// ── Facilitator fee payment ──────────────────────────────────────────────────
// lib/payments.ts sends the prompt, reserves the fee and records the result.
// This action only confirms the caller is a facilitator and reports the outcome.

export async function initiateFacilitatorCharge(
  bookingId: string,
  phone: string,
  amount: number,
  reference: string,
): Promise<{ success: boolean; authorizationUrl?: string; error?: string; paymentMayBePending?: boolean }> {
  const supabase = await requireFacilitatorAccess();

  if (!bookingId || !Number.isSafeInteger(amount) || amount < 1) {
    return { success: false, error: "A valid booking and fee amount are required." };
  }
  if (typeof phone !== "string") {
    return { success: false, error: "Enter a valid customer phone number." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const reply = await initiatePayment({
    kind: "facilitator",
    id: bookingId,
    phone,
    amount,
    reference,
    actorId: user?.id ?? null,
  });

  if (reply.httpStatus === 200) {
    return { success: true, authorizationUrl: reply.body.authorizationUrl };
  }
  return {
    success: false,
    error: reply.body.error,
    paymentMayBePending: reply.body.paymentMayBePending,
  };
}
