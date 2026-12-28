"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";

/**
 * Review actions. The Django backend checks that the booking is the customer's own and
 * completed, keeps the review pending, refreshes the car's rating, and sends the emails.
 */

export interface ReviewInput {
  bookingId: string;
  rating: number;
  title: string;
  comment: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function toActionError(err: unknown): never {
  if (err instanceof ApiError) {
    throw new ActionError(err.status === 401 ? "unauthenticated" : "invalid", err.message);
  }
  throw err;
}

function rethrow(err: unknown, fallback: string): never {
  if (err instanceof ApiError) throw new Error(err.message || fallback);
  throw err;
}

export async function submitReview(input: ReviewInput): Promise<ActionResult<{ saved: true }>> {
  return runAction("submitReview", async () => {
    const bookingId = clean(input?.bookingId, 64);
    const rating = Number(input?.rating);
    const title = clean(input?.title, 120);
    const comment = clean(input?.comment, 1500);

    if (!UUID_PATTERN.test(bookingId)) throw new ActionError("invalid", "This booking could not be found.");
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new ActionError("invalid", "Please choose a rating from 1 to 5 stars.");
    }
    if (comment.length < 10) throw new ActionError("invalid", "Please write at least a short sentence about your experience.");

    const user = await getCurrentUser();
    if (!user) throw new ActionError("unauthenticated", "Please sign in to leave a review.");

    try {
      await apiFetch("/reviews/", {
        method: "POST",
        auth: true,
        body: { booking_id: bookingId, rating, title, comment },
      });
    } catch (err) {
      toActionError(err);
    }
    return { saved: true as const };
  });
}

export interface ReviewableBooking {
  bookingId: string;
  carName: string;
  startDate: string | null;
  review: { status: "pending" | "approved" | "rejected"; rating: number } | null;
}

interface BackendReviewable {
  booking_id: string;
  car_name: string;
  pickup_date: string | null;
  review_status: "pending" | "approved" | "rejected" | null;
  rating: number | null;
}

/** Completed car-hire bookings for the signed-in customer, with any review they already left. */
export async function fetchMyReviewableBookings(): Promise<ActionResult<ReviewableBooking[]>> {
  return runAction("fetchMyReviewableBookings", async () => {
    const user = await getCurrentUser();
    if (!user) throw new ActionError("unauthenticated", "Please sign in to see your trips.");

    try {
      const rows = await apiFetch<BackendReviewable[]>("/reviews/reviewable/", { auth: true });
      return rows.map((row) => ({
        bookingId: row.booking_id,
        carName: row.car_name || "Car hire",
        startDate: row.pickup_date,
        review:
          row.review_status && row.rating != null
            ? { status: row.review_status, rating: row.rating }
            : null,
      }));
    } catch {
      throw new ActionError("unavailable", "Your trips could not be loaded. Please try again.");
    }
  });
}

export interface PendingReview {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  author_name: string | null;
  car_name: string;
  created_at: string;
}

interface BackendPendingReview {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  author_name: string | null;
  car_name: string;
  date: string;
}

/** Reviews waiting for moderation. Staff only. */
export async function fetchPendingReviews(): Promise<ActionResult<PendingReview[]>> {
  return runAction("fetchPendingReviews", async () => {
    await requireRole(ADMIN_ROLES);
    try {
      const rows = await apiFetch<BackendPendingReview[]>("/staff/reviews/pending/", { auth: true });
      return rows.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title ?? null,
        comment: r.comment,
        author_name: r.author_name ?? null,
        car_name: r.car_name,
        created_at: r.date,
      }));
    } catch {
      throw new ActionError("unavailable", "Pending reviews could not be loaded.");
    }
  });
}

/** Approve or reject a review. The backend refreshes the car's rating and emails the customer. Staff only. */
export async function moderateReview(
  reviewId: string,
  status: "approved" | "rejected",
): Promise<ActionResult<{ saved: true }>> {
  return runAction("moderateReview", async () => {
    const id = clean(reviewId, 64);
    if (!UUID_PATTERN.test(id)) throw new ActionError("invalid", "Invalid review.");
    if (status !== "approved" && status !== "rejected") throw new ActionError("invalid", "Invalid decision.");
    await requireRole(ADMIN_ROLES);
    try {
      await apiFetch(`/staff/reviews/${id}/moderate/`, { method: "POST", auth: true, body: { status } });
    } catch (err) {
      rethrow(err, "The review could not be updated.");
    }
    return { saved: true as const };
  });
}
