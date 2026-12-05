import { Suspense } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { AppImage } from "@/components/ui/app-image";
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
      {error ? decodeURIComponent(error) : "Unable to complete authentication."}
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
      <div className="pt-24 pb-12 sm:pt-28">
        <Card className="rounded-2xl border-border/80 bg-card/95 p-7 text-center shadow-2xl backdrop-blur-md transition-all duration-300 animate-in fade-in-0 slide-in-from-bottom-3 sm:p-8">
          <div className="mb-6 space-y-3">
            <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15 text-destructive border border-transparent ring-4 ring-destructive/10 animate-in zoom-in-75 duration-300">
                <AlertCircle className="h-6 w-6" />
              </div>
              <AppImage
                src="/logo.ico"
                alt="Cosmara"
                width={22}
                height={22}
                className="absolute -bottom-0.5 -right-0.5 rounded-full border border-border bg-card p-0.5 shadow-sm"
              />
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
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
            <Button
              asChild
              className="h-11 w-full rounded-xl bg-accent font-semibold text-accent-foreground shadow-md shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90"
            >
              <Link href="/auth/login">Back to sign in</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-10 w-full rounded-xl"
            >
              <Link href="/">Go home</Link>
            </Button>
          </div>
        </Card>
      </div>
    </AuthShell>
  );
}
