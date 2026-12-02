import { Suspense } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Authentication Error",
  robots: { index: false, follow: false },
};

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <p className="text-sm leading-relaxed text-muted-foreground">
      {error
        ? decodeURIComponent(error)
        : "Unable to complete authentication."}
    </p>
  );
}

export default function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <AuthShell>
      <Card className="rounded-2xl border-border/80 bg-card/95 p-7 text-center shadow-2xl backdrop-blur-md sm:p-8">
        <div className="mb-6 space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Authentication error
          </h1>
          <Suspense
            fallback={
              <p className="text-sm text-muted-foreground">Loading…</p>
            }
          >
            <ErrorContent searchParams={searchParams} />
          </Suspense>
        </div>
        <div className="space-y-2.5">
          <Button asChild className="h-11 w-full rounded-xl font-semibold">
            <Link href="/auth/login">Back to sign in</Link>
          </Button>
          <Button asChild variant="outline" className="h-10 w-full rounded-xl">
            <Link href="/">Go home</Link>
          </Button>
        </div>
      </Card>
    </AuthShell>
  );
}