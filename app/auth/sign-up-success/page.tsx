import { Suspense } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { AppImage } from "@/components/ui/app-image";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, CheckCircle2, Sparkles } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Check Your Email",
  robots: { index: false, follow: false },
};

async function SuccessContent({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;

  return (
    <Card className="w-full rounded-2xl border-border/80 bg-card/95 p-7 text-center shadow-2xl backdrop-blur-md transition-all duration-300 animate-in fade-in-0 slide-in-from-bottom-3 sm:p-8">
      <div className="space-y-5">
        <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 border border-transparent ring-4 ring-emerald-500/10 animate-in zoom-in-75 duration-300">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <AppImage
            src="/favicon.ico"
            alt="Cosmara"
            width={22}
            height={22}
            className="absolute -bottom-0.5 -right-0.5 rounded-full border border-border bg-card p-0.5 shadow-sm"
          />
        </div>

        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Verify your email
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Confirmation link sent to
          </p>
          {email && (
            <p className="mt-1 break-all rounded-lg bg-muted/60 px-3 py-1.5 text-sm font-semibold text-foreground">
              {decodeURIComponent(email)}
            </p>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-left text-xs leading-relaxed text-muted-foreground">
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <p>Open the verification email to activate your Cosmara account.</p>
          </div>
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <p>
              Once confirmed, sign in to book vehicles, airport pickups, and
              tours.
            </p>
          </div>
          <p className="pl-6 text-[11px] text-muted-foreground/80">
            Check your spam or promotions folder if it does not appear within a
            few minutes.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <Button
            asChild
            className="h-11 w-full rounded-xl bg-accent font-semibold text-accent-foreground shadow-md shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90"
          >
            <Link href="/auth/login">Go to sign in</Link>
          </Button>
          <Button asChild variant="outline" className="h-10 w-full rounded-xl">
            <Link href="/auth/sign-up">Back to sign up</Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}

export default function SignUpSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  return (
    <AuthShell>
      <div className="pt-24 pb-12 sm:pt-28">
        <Suspense
          fallback={
            <Card className="w-full rounded-2xl border-border/80 bg-card/95 p-8 text-center shadow-2xl backdrop-blur-md">
              <p className="text-sm text-muted-foreground">Loading…</p>
            </Card>
          }
        >
          <SuccessContent searchParams={searchParams} />
        </Suspense>
      </div>
    </AuthShell>
  );
}
