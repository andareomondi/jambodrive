"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { submitReview } from "@/lib/actions/reviews";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";

interface ReviewFormProps {
  bookingId: string;
  carName: string;
  onSubmitted?: () => void;
}

export function ReviewForm({ bookingId, carName, onSubmitted }: ReviewFormProps) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (rating === 0) {
      toast.error("Please choose a star rating.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitReview({ bookingId, rating, title, comment });
      if (result.ok) {
        toast.success("Thank you. Your review will appear once it has been approved.");
        onSubmitted?.();
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-card p-5">
      <p className="text-sm font-semibold text-foreground">How was your {carName}?</p>

      <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={rating === star}
            aria-label={`${star} star${star > 1 ? "s" : ""}`}
            onClick={() => setRating(star)}
            className="rounded p-0.5 focus:outline-none focus:ring-2 focus:ring-accent/50"
          >
            <Star
              aria-hidden="true"
              className={cn(
                "h-7 w-7 transition-colors",
                rating >= star ? "fill-accent text-accent" : "text-muted-foreground/40 hover:text-accent/60",
              )}
            />
          </button>
        ))}
      </div>

      <input
        type="text"
        value={title}
        maxLength={120}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Headline (optional)"
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
      />

      <textarea
        value={comment}
        maxLength={1500}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Tell others about the car and the service"
        rows={4}
        className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
      />

      <Button type="submit" disabled={submitting} className="bg-accent text-accent-foreground hover:bg-accent/90">
        {submitting ? "Submitting..." : "Submit review"}
      </Button>
    </form>
  );
}
