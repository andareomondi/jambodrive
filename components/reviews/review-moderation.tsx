"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StarRating } from "@/components/reviews/star-rating";
import { fetchPendingReviews, moderateReview, type PendingReview } from "@/lib/actions/reviews";

/** Staff queue for approving or rejecting customer reviews. Shows an empty state when nothing is waiting. */
export function ReviewModeration() {
  const [items, setItems] = useState<PendingReview[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchPendingReviews().then((result) => {
      if (!active) return;
      if (result.ok) setItems(result.data);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const decide = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    const result = await moderateReview(id, status);
    setBusyId(null);
    if (result.ok) {
      toast.success(status === "approved" ? "Review published." : "Review rejected.");
      setItems((current) => current.filter((item) => item.id !== id));
    } else {
      toast.error(result.message);
    }
  };

  if (!loaded) return null;

  return (
    <section className="mx-auto mt-6 w-full max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="review-queue-heading">
      <h2 id="review-queue-heading" className="mb-4 text-xl font-bold tracking-tight">
        Reviews awaiting approval{items.length > 0 ? ` (${items.length})` : ""}
      </h2>
      {items.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          No reviews are waiting. New reviews appear here before they are published.
        </p>
      )}
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold">{item.car_name}</span>
              <span className="text-muted-foreground">{item.author_name ?? "Customer"}</span>
            </div>
            <div className="mt-2">
              <StarRating value={item.rating} size={14} />
            </div>
            {item.title && <p className="mt-2 font-medium">{item.title}</p>}
            <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{item.comment}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" disabled={busyId === item.id} onClick={() => decide(item.id, "approved")}>
                Approve
              </Button>
              <Button size="sm" variant="outline" disabled={busyId === item.id} onClick={() => decide(item.id, "rejected")}>
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
