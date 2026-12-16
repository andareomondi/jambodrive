"use client";

import { useEffect, useState } from "react";
import { ReviewForm } from "@/components/reviews/review-form";
import { StarRating } from "@/components/reviews/star-rating";
import { fetchMyReviewableBookings, type ReviewableBooking } from "@/lib/actions/reviews";

const STATUS_COPY = {
  pending: "Thanks. Your review is waiting for approval.",
  approved: "Your review is live.",
  rejected: "This review was not published.",
} as const;

function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
}

/** Lists completed car hires so the customer can rate them. Loads on the client after sign-in. */
export function MyTripReviews() {
  const [items, setItems] = useState<ReviewableBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = () =>
    fetchMyReviewableBookings().then((result) => {
      if (result.ok) {
        setItems(result.data);
        setError(null);
      } else {
        setError(result.message);
      }
    });

  useEffect(() => {
    let active = true;
    fetchMyReviewableBookings().then((result) => {
      if (!active) return;
      if (result.ok) {
        setItems(result.data);
        setError(null);
      } else {
        setError(result.message);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (error) return null;
  if (!items || items.length === 0) return null;

  return (
    <section className="mx-auto mt-10 w-full max-w-5xl px-4 sm:px-6" aria-labelledby="my-reviews-heading">
      <h2 id="my-reviews-heading" className="mb-4 text-xl font-bold tracking-tight">
        Rate your car hires
      </h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.bookingId} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{item.carName}</p>
                <p className="text-sm text-muted-foreground">{formatDate(item.startDate)}</p>
              </div>
              {item.review ? (
                <div className="flex items-center gap-2 text-sm">
                  <StarRating value={item.review.rating} size={14} />
                  <span className="text-muted-foreground">{STATUS_COPY[item.review.status]}</span>
                </div>
              ) : openId === item.bookingId ? null : (
                <button
                  type="button"
                  onClick={() => setOpenId(item.bookingId)}
                  className="rounded-lg border border-accent px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent hover:text-accent-foreground"
                >
                  Leave a review
                </button>
              )}
            </div>
            {!item.review && openId === item.bookingId && (
              <div className="mt-4">
                <ReviewForm
                  bookingId={item.bookingId}
                  carName={item.carName}
                  onSubmitted={() => {
                    setOpenId(null);
                    load();
                  }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
