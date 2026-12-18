import { AlertCircle } from "lucide-react";

export interface ServiceOverviewItem {
  key: string;
  label: string;
  /** The one number that matters for this service. */
  figure: number | string;
  /** Plain-language context under the number. */
  caption: string;
  /** Items that need someone to act now. Zero means nothing is waiting. */
  attention: number;
  /** Where the card leads: an in-page anchor. */
  href: string;
}

/**
 * One calm card per service. Each card is a single link to that service's section, so the
 * whole card is the target, with a visible focus ring for keyboard users.
 */
export function ServiceOverview({ items }: { items: ServiceOverviewItem[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {items.map((item) => {
        const waiting = item.attention > 0;
        return (
          <li key={item.key}>
            <a
              href={item.href}
              className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-foreground">{item.label}</span>
                {waiting ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.attention} need action
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">All clear</span>
                )}
              </div>
              <p className="mt-4 font-display text-4xl font-medium leading-none text-foreground tabular-nums">{item.figure}</p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.caption}</p>
              <span className="mt-auto pt-4 text-sm font-medium text-accent group-hover:underline">Go to {item.label.toLowerCase()}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
