"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { toBooking, type BackendBooking } from "@/lib/services/bookings";
import type { Booking } from "@/types";

/**
 * Customer booking changes. The Django backend checks ownership and the allowed status
 * changes, rechecks the car's dates on restore, and sends the emails.
 */

function toActionError(err: unknown): never {
  if (err instanceof ApiError) {
    if (err.status === 404) throw new ActionError("unavailable", "Booking not found.");
    throw new ActionError(err.status === 401 ? "unauthenticated" : "unavailable", err.message);
  }
  throw err;
}

/** Customers may cancel their own pending or confirmed bookings. Staff may cancel any booking. */
export async function cancelBookingAction(id: string): Promise<ActionResult<Booking>> {
  return runAction("cancelBookingAction", async () => {
    if (!id) throw new ActionError("invalid", "A booking is required.");
    const user = await getCurrentUser();
    if (!user) throw new ActionError("unauthenticated", "Please sign in to continue.");

    try {
      const row = await apiFetch<BackendBooking>(`/bookings/${id}/cancel/`, { method: "POST", auth: true });
      return toBooking(row);
    } catch (err) {
      toActionError(err);
    }
  });
}

export async function restoreBookingAction(
  id: string,
  previousStatus: "pending" | "confirmed",
): Promise<ActionResult<Booking>> {
  return runAction("restoreBookingAction", async () => {
    if (!id) throw new ActionError("invalid", "A booking is required.");
    if (previousStatus !== "pending" && previousStatus !== "confirmed") {
      throw new ActionError("invalid", "The previous booking status is not restorable.");
    }
    const user = await getCurrentUser();
    if (!user) throw new ActionError("unauthenticated", "Please sign in to continue.");

    try {
      const row = await apiFetch<BackendBooking>(`/bookings/${id}/restore/`, {
        method: "POST",
        auth: true,
        body: { previous_status: previousStatus },
      });
      return toBooking(row);
    } catch (err) {
      toActionError(err);
    }
  });
}
