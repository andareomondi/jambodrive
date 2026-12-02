"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, ArrowRight, Car, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { safeRedirectTarget } from "@/lib/auth/safe-redirect";
import { ROOT_HOST } from "@/lib/routing/surfaces";

function navigateTo(router: ReturnType<typeof useRouter>, target: string) {
  if (/^https?:\/\//.test(target)) {
    window.location.assign(target);
    return;
  }
  router.replace(target);
  router.refresh();
}

function UnverifiedWarning({
  onResend,
  isLoading,
}: {
  onResend: () => void;
  isLoading: boolean;
}) {
  return (
    <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5">
      <div className="flex gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <div className="flex-1 space-y-2">
          <p className="text-sm font-semibold text-foreground">
            Email not verified
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Verify your email address before signing in. Check your inbox for the
            confirmation link.
          </p>
          <Button
            type="button"
            onClick={onResend}
            disabled={isLoading}
            size="sm"
            variant="outline"
            className="w-full rounded-lg border-destructive/30 text-destructive hover:bg-destructive/10"
          >
            {isLoading ? "Sending…" : "Resend verification email"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = safeRedirectTarget(
    searchParams.get("returnUrl"),
    "/dashboard",
    ROOT_HOST,
  );

  const turnstileRef = useRef<TurnstileInstance>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [showUnverified, setShowUnverified] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");

  const resetCaptcha = () => {
    setCaptchaToken(null);
    turnstileRef.current?.reset();
  };

  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session) {
        navigateTo(router, returnUrl);
      } else {
        setIsCheckingSession(false);
      }
    };
    void checkSession();
    return () => {
      active = false;
    };
  }, [router, returnUrl]);

  const handleResendVerification = async () => {
    if (!captchaToken) {
      toast.error("Complete the security check first.");
      return;
    }
    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: unverifiedEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=/dashboard`,
          captchaToken,
        },
      });
      resetCaptcha();
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Verification email sent. Check your inbox.");
      setShowUnverified(false);
    } catch {
      toast.error("Failed to resend verification email.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Enter both email and password.");
      return;
    }
    if (!captchaToken) {
      toast.error("Complete the security check.");
      return;
    }

    setIsLoading(true);
    setShowUnverified(false);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken },
      });

      resetCaptcha();

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("email not confirmed")) {
          setUnverifiedEmail(email);
          setShowUnverified(true);
          return;
        }
        toast.error(error.message);
        return;
      }

      if (data.user && !data.user.email_confirmed_at) {
        setUnverifiedEmail(email);
        setShowUnverified(true);
        await supabase.auth.signOut();
        return;
      }

      toast.success("Signed in.");
      navigateTo(router, returnUrl);
    } catch {
      toast.error("Could not sign in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isCheckingSession) {
    return (
      <AuthShell>
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-accent" />
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <Card className="rounded-2xl border-border/80 bg-card/95 p-7 shadow-2xl backdrop-blur-md sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Car className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Sign in
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Access your Cosmara bookings and trips
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/auth/forgot-password"
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <Turnstile
            ref={turnstileRef}
            siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
            onSuccess={setCaptchaToken}
            onExpire={() => setCaptchaToken(null)}
            onError={() => setCaptchaToken(null)}
            options={{ theme: "auto" }}
          />

          <Button
            type="submit"
            className="h-11 w-full rounded-xl font-semibold"
            disabled={isLoading || !captchaToken}
          >
            {isLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <>
                Sign in
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        {showUnverified && (
          <UnverifiedWarning
            onResend={handleResendVerification}
            isLoading={isLoading}
          />
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Need an account?{" "}
          <Link
            href="/auth/sign-up"
            className="font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Create one
          </Link>
        </p>
      </Card>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthShell>
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-accent" />
          </div>
        </AuthShell>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}