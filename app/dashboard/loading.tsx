export default function DashboardLoading() {
  return (
    <main
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading your dashboard</span>
      <div className="space-y-3">
        <div className="h-10 w-72 max-w-full animate-pulse rounded-xl bg-muted" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
      </div>
      <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/50" />
      <div className="h-12 animate-pulse rounded-2xl bg-muted/60" />
      <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
    </main>
  );
}
