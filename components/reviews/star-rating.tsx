import { Star } from "lucide-react";

/** Read-only star display. `value` may be fractional, e.g. 4.3. */
export function StarRating({ value, size = 16 }: { value: number; size?: number }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          style={{ width: size, height: size }}
          className={
            rounded >= star
              ? "fill-accent text-accent"
              : rounded >= star - 0.5
                ? "fill-accent/50 text-accent"
                : "text-muted-foreground/40"
          }
        />
      ))}
    </span>
  );
}
