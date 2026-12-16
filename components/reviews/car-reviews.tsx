import { StarRating } from "@/components/reviews/star-rating";
import type { PublicReview } from "@/lib/services/reviews";

interface CarReviewsProps {
  reviews: PublicReview[];
  rating: number | null;
  count: number | null;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" });
}

export function CarReviews({ reviews, rating, count }: CarReviewsProps) {
  const total = count ?? 0;

  return (
    <section className="mt-16 border-t border-border/70 pt-10 sm:mt-20 sm:pt-14" aria-labelledby="car-reviews-heading">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent">From customers</p>
          <h2 id="car-reviews-heading" className="font-display text-3xl font-medium text-foreground sm:text-4xl">
            Reviews
          </h2>
        </div>
        {total > 0 && rating !== null ? (
          <div className="flex items-center gap-3">
            <StarRating value={Number(rating)} size={20} />
            <span className="text-sm text-muted-foreground">
              {Number(rating).toFixed(1)} · {total} {total === 1 ? "review" : "reviews"}
            </span>
          </div>
        ) : null}
      </div>

      {reviews.length === 0 ? (
        <p className="text-muted-foreground">No reviews yet. Reviews appear here after a completed rental.</p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {reviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <StarRating value={review.rating} />
              {review.title ? <p className="mt-3 font-semibold text-foreground">{review.title}</p> : null}
              {review.comment ? (
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{review.comment}</p>
              ) : null}
              <p className="mt-4 text-xs text-muted-foreground">
                {review.author_name ?? "Cosmara customer"} · {formatDate(review.date)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
