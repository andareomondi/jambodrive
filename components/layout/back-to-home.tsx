import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { surfaceUrl } from "@/lib/routing/surfaces";

const TONE = {
  /** For pages on the theme background. */
  default: "border-border/70 bg-card/60 text-muted-foreground hover:border-accent/40 hover:text-accent",
  /** For pages with a dark photographic background. */
  onDark: "border-white/20 bg-black/35 text-white/85 hover:border-white/40 hover:text-white",
} as const;

export function BackToHome({
  tone = "default",
  className,
}: {
  tone?: keyof typeof TONE;
  className?: string;
}) {
  return (
    <Link
      href={surfaceUrl("main")}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold backdrop-blur transition-colors",
        TONE[tone],
        className,
      )}
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      Back to home
    </Link>
  );
}
