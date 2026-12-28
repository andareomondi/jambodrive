"use server";

import { ApiError, apiFetch } from "@/lib/api/client";
import { STAFF_ROLES, requireRole } from "@/lib/auth/require-role";

/**
 * Vehicle returns for facilitators and super admins. The Django backend checks the booking,
 * works out late fees, completes returns, frees the car and sends the emails. A return with
 * a fee completes only after its payment is confirmed.
 */

/** Largest damage fee a facilitator may enter, in shillings. */
const MAX_DAMAGE_FEE = 10_000_000;
const MAX_NOTES_LENGTH = 5000;

function invalidReturnInput(bookingId: string, notes: string, damageFee: number): string | null {
  if (!bookingId) return "Invalid return details.";
  if (typeof notes !== "string" || notes.length > MAX_NOTES_LENGTH) return "Invalid return details.";
  if (!Number.isSafeInteger(damageFee) || damageFee < 0 || damageFee > MAX_DAMAGE_FEE) {
    return "Invalid return details.";
  }
  return null;
}

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message || fallback;
  throw err;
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
  await requireRole(STAFF_ROLES);

  const invalid = invalidReturnInput(bookingId, notes, damageFee);
  if (invalid || !carId) return { success: false, error: invalid ?? "Invalid return details." };

  try {
    await apiFetch(`/staff/bookings/${bookingId}/return/`, {
      method: "POST",
      body: { notes, damage_fee: damageFee },
      auth: true,
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: errorMessage(err, "This return could not be completed.") };
  }
}

/**
 * Starts the Paystack checkout for a return's fee. The backend saves the inspection notes
 * now, so when the payment is confirmed (by its webhook, even if this screen has closed)
 * the return completes with them.
 */
export async function initiateFacilitatorCharge(
  bookingId: string,
  carId: string,
  notes: string,
  damageFee: number,
): Promise<{ success: boolean; authorizationUrl?: string; error?: string }> {
  await requireRole(STAFF_ROLES);

  const invalid = invalidReturnInput(bookingId, notes, damageFee);
  if (invalid || !carId) return { success: false, error: invalid ?? "Invalid return details." };

  try {
    const payment = await apiFetch<{ authorization_url: string | null }>(
      `/staff/bookings/${bookingId}/return/charge/`,
      { method: "POST", body: { notes, damage_fee: damageFee }, auth: true },
    );
    if (payment.authorization_url) {
      return { success: true, authorizationUrl: payment.authorization_url };
    }
    return { success: false, error: "Could not start the payment." };
  } catch (err) {
    return { success: false, error: errorMessage(err, "Could not start the payment.") };
  }
}
