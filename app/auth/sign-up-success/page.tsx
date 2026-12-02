import { Suspense } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, Car, CheckCircle2 } from "lucide-react";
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
    <Card className="w-full rounded-2xl border-border/80 bg-card/95 p-7 text-center shadow-2xl backdrop-blur-md sm:p-8">
      <div className="space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Verify your email
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Confirmation link sent to
          </p>
          {email && (
            <p className="mt-1 break-all text-sm font-semibold text-foreground">
              {decodeURIComponent(email)}
            </p>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-left text-xs leading-relaxed text-muted-foreground">
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <p>Open the verification email to activate your account.</p>
          </div>
          <div className="flex items-start gap-2.5">
            <Car className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p>Once confirmed, you can sign in to book cars and transfers.</p>
          </div>
          <p className="pl-6 text-[11px] text-muted-foreground/80">
            Check your spam or promotions folder if it does not appear.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <Button asChild className="h-11 w-full rounded-xl font-semibold">
            <Link href="/auth/login">Go to sign in</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-10 w-full rounded-xl"
          >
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
      <Suspense
        fallback={
          <Card className="w-full rounded-2xl border-border/80 bg-card/95 p-8 text-center shadow-2xl backdrop-blur-md">
            <p className="text-sm text-muted-foreground">Loading…</p>
          </Card>
        }
      >
        <SuccessContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}