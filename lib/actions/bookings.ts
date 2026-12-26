"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { requireRole, STAFF_ROLES } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { notifyBookingChange } from "@/lib/email/booking-events";
import type { Booking, BookingStatusUpdate } from "@/types";

const CANCELLABLE_STATUSES = ["pending", "confirmed"];

/** The customer who owns a booking may change it. Anyone else needs a staff role. */
async function assertCanChangeBooking(ownerId: string | null, userId: string) {
  if (ownerId === userId) return;
  await requireRole(STAFF_ROLES).catch(() => {
    throw new ActionError("invalid", "You can only change your own bookings.");
  });
}

/**
 * Customers may cancel their own pending or confirmed bookings; staff may
 * cancel any booking. Ownership is checked here, not only by RLS.
 */
export async function cancelBookingAction(id: string): Promise<ActionResult<Booking>> {
  return runAction("cancelBookingAction", async () => {
    if (!id) throw new ActionError("invalid", "A booking is required.");

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) throw new ActionError("unauthenticated", "Please sign in to continue.");

    const { data: current, error: lookupError } = await supabase
      .from("bookings")
      .select("status, profile_id")
      .eq("id", id)
      .single();
    if (lookupError || !current) throw new ActionError("unavailable", "Booking not found.");

    if (!CANCELLABLE_STATUSES.includes(current.status ?? "")) {
      throw new ActionError("unavailable", "This booking can no longer be cancelled.");
    }

    await assertCanChangeBooking(current.profile_id, user.id);

    const { data, error } = await supabase
      .from("bookings")
      .update({ status: "cancelled" } satisfies BookingStatusUpdate)
      .eq("id", id)
      .select("*, cars ( name, image ), profiles ( full_name, email, phone )")
      .single();

    if (error) throw new Error(`cancelBooking: ${error.message}`);
    await notifyBookingChange({
      key: `booking-cancelled:${id}`,
      event: "Booking cancelled",
      subject: "Your booking has been cancelled",
      message: "Your booking has been cancelled. If you did not ask for this, please contact us.",
      booking: data,
    });
    return data;
  });
}

export async function restoreBookingAction(
  id: string,
  previousStatus: "pending" | "confirmed",
): Promise<ActionResult<Booking>> {
  return runAction("restoreBookingAction", async () => {
    if (!id) throw new ActionError("invalid", "A booking is required.");
    if (!CANCELLABLE_STATUSES.includes(previousStatus)) {
      throw new ActionError("invalid", "The previous booking status is not restorable.");
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) throw new ActionError("unauthenticated", "Please sign in to continue.");

    const { data: current, error: lookupError } = await supabase
      .from("bookings")
      .select("status, profile_id")
      .eq("id", id)
      .single();
    if (lookupError || !current) throw new ActionError("unavailable", "Booking not found.");
    if (current.status !== "cancelled") throw new ActionError("unavailable", "This booking is no longer cancelled.");
    await assertCanChangeBooking(current.profile_id, user.id);

    const { data, error } = await supabase
      .from("bookings")
      .update({ status: previousStatus } satisfies BookingStatusUpdate)
      .eq("id", id)
      .select("*, cars ( name, image ), profiles ( full_name, email, phone )")
      .single();
    if (error) throw new Error(`restoreBooking: ${error.message}`);
    await notifyBookingChange({
      key: `booking-restored:${id}`,
      event: "Booking restored",
      subject: "Your booking has been restored",
      message: "Your cancelled booking has been restored.",
      booking: data,
    });
    return data;
  });
}
