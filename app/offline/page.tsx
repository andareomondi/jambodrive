import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "You're offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="font-display text-3xl font-semibold text-foreground">You&apos;re offline</h1>
      <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
        Check your connection and try again. Payments and bookings need a connection to confirm.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        Try again
      </Link>
    </main>
  );
}
