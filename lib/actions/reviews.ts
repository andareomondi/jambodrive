"use server";

import { notifyEvent } from "@/lib/email/parties";
import { profileContact } from "@/lib/email/contact";
import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";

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

/** "David Ndwiga" -> "David N." so reviews show a name without a full surname. */
function displayName(fullName: string | null | undefined): string {
  const parts = clean(fullName, 120).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Cosmara customer";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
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

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new ActionError("unauthenticated", "Please sign in to leave a review.");

    // Only the customer's own completed booking can be reviewed. The insert policy checks this too.
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, car_id, status")
      .eq("id", bookingId)
      .eq("profile_id", user.id)
      .maybeSingle();
    if (bookingError) throw new Error(`submitReview booking lookup: ${bookingError.message}`);
    if (!booking || booking.status !== "completed" || !booking.car_id) {
      throw new ActionError("invalid", "You can review a car once its booking is completed.");
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    const { error } = await supabase.from("reviews").insert({
      car_id: booking.car_id,
      profile_id: user.id,
      booking_id: booking.id,
      rating,
      title: title || null,
      comment,
      author_name: displayName(profile?.full_name),
      status: "pending",
    });

    if (error) {
      if (error.code === "23505") throw new ActionError("invalid", "You have already reviewed this booking.");
      throw new Error(`submitReview insert: ${error.message}`);
    }

    await notifyEvent({
      key: `review-submitted:${booking.id}`,
      event: "Review submitted",
      subject: "Thank you for your review",
      message: "Thank you for reviewing your hire. It will appear on our site once approved.",
      facts: [["Rating", `${rating} / 5`], ["Title", title || "—"], ["Status", "Pending approval"]],
      customer: await profileContact(user.id),
    });
    return { saved: true as const };
  });
}

export interface ReviewableBooking {
  bookingId: string;
  carName: string;
  startDate: string | null;
  review: { status: "pending" | "approved" | "rejected"; rating: number } | null;
}

/** Completed car-hire bookings for the signed-in customer, with any review they already left. */
export async function fetchMyReviewableBookings(): Promise<ActionResult<ReviewableBooking[]>> {
  return runAction("fetchMyReviewableBookings", async () => {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) throw new ActionError("unauthenticated", "Please sign in to see your trips.");

    const { data: bookings, error } = await supabase
      .from("bookings")
      .select("id, pickup_date, cars(name, model)")
      .eq("profile_id", user.id)
      .eq("status", "completed")
      .order("pickup_date", { ascending: false })
      .limit(50);
    if (error) throw new ActionError("unavailable", "Your trips could not be loaded. Please try again.");

    const { data: reviews, error: reviewError } = await supabase
      .from("reviews")
      .select("booking_id, status, rating")
      .eq("profile_id", user.id)
      .not("booking_id", "is", null);
    if (reviewError) throw new ActionError("unavailable", "Your reviews could not be loaded. Please try again.");

    const byBooking = new Map((reviews ?? []).map((r) => [r.booking_id as string, r]));

    return (bookings ?? []).map((b) => {
      const car = Array.isArray(b.cars) ? b.cars[0] : b.cars;
      const existing = byBooking.get(b.id);
      return {
        bookingId: b.id,
        carName: car ? `${car.name} ${car.model ?? ""}`.trim() : "Car hire",
        startDate: b.pickup_date ?? null,
        review: existing
          ? { status: existing.status as "pending" | "approved" | "rejected", rating: existing.rating }
          : null,
      };
    });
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

function assertStaff() {
  return requireRole(ADMIN_ROLES);
}

/** Reviews waiting for moderation. Staff only. */
export async function fetchPendingReviews(): Promise<ActionResult<PendingReview[]>> {
  return runAction("fetchPendingReviews", async () => {
    const { supabase } = await assertStaff();
    const { data, error } = await supabase
      .from("reviews")
      .select("id, rating, title, comment, author_name, created_at, cars(name, model)")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) throw new ActionError("unavailable", "Pending reviews could not be loaded.");
    return (data ?? []).map((r) => {
      const car = Array.isArray(r.cars) ? r.cars[0] : r.cars;
      return {
        id: r.id,
        rating: r.rating,
        title: r.title ?? null,
        comment: r.comment,
        author_name: r.author_name ?? null,
        car_name: car ? `${car.name} ${car.model ?? ""}`.trim() : "Unknown car",
        created_at: r.created_at,
      };
    });
  });
}

/** Approve or reject a review. The database trigger refreshes the car's rating. Staff only. */
export async function moderateReview(
  reviewId: string,
  status: "approved" | "rejected",
): Promise<ActionResult<{ saved: true }>> {
  return runAction("moderateReview", async () => {
    const id = clean(reviewId, 64);
    if (!UUID_PATTERN.test(id)) throw new ActionError("invalid", "Invalid review.");
    if (status !== "approved" && status !== "rejected") throw new ActionError("invalid", "Invalid decision.");
    const { supabase } = await assertStaff();
    const { data: review, error } = await supabase
      .from("reviews")
      .update({ status })
      .eq("id", id)
      .select("profile_id")
      .single();
    if (error) throw new ActionError("unavailable", "The review could not be updated.");
    await notifyEvent({
      key: `review-moderated:${id}:${status}`,
      event: `Review ${status}`,
      subject: status === "approved" ? "Your review is now live" : "Update on your review",
      message: status === "approved" ? "Thank you. Your review is now live on our site." : "Your review was not published.",
      facts: [["Decision", status]],
      customer: await profileContact(review.profile_id),
    });
    return { saved: true as const };
  });
}
