import { cn } from "@/lib/utils";

const STEPS = ["Cart", "Details and payment", "Order placed"];

/** Where the shopper is in the buying flow. `current` is 1 to 3. */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="mb-8 flex items-center gap-3 text-sm" aria-label="Checkout progress">
      {STEPS.map((label, index) => {
        const step = index + 1;
        const state = step < current ? "done" : step === current ? "current" : "next";
        return (
          <li key={label} className="flex items-center gap-3" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                state === "next" ? "border border-border text-muted-foreground" : "bg-foreground text-background",
              )}
            >
              {step}
            </span>
            <span className={cn("hidden sm:inline", state === "next" ? "text-muted-foreground" : "font-medium text-foreground")}>
              {label}
            </span>
            {step < STEPS.length && <span className="h-px w-6 bg-border sm:w-10" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
