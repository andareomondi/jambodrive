"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { safeRedirectTarget } from "@/lib/auth/safe-redirect";
import { ROOT_HOST } from "@/lib/routing/surfaces";
import {
  GoogleSignInButton,
  AuthDivider,
} from "@/components/auth/google-sign-in-button";

function navigateTo(router: ReturnType<typeof useRouter>, target: string) {
  if (/^https?:\/\//.test(target)) {
    window.location.assign(target);
    return;
  }
  router.replace(target);
  router.refresh();
}

function BrandMark() {
  return (
    <div className="mx-auto mb-3.5 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/25 bg-accent/10 p-1.5 shadow-sm transition-transform duration-300 hover:scale-105">
      <AppImage
        src="/favicon.ico"
        alt="Cosmara"
        width={34}
        height={34}
        className="rounded-xl"
        priority
      />
    </div>
  );
}

function UnverifiedWarning({
  email,
  onResend,
  isLoading,
}: {
  email: string;
  onResend: () => void;
  isLoading: boolean;
}) {
  return (
    <div
      role="alert"
      className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 animate-in fade-in-0 slide-in-from-top-2 duration-200"
    >
      <div className="flex gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <div className="flex-1 space-y-2">
          <p className="text-sm font-semibold text-foreground">
            Email not verified
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Verify <span className="font-medium text-foreground">{email}</span>{" "}
            before signing in. Check your inbox or spam folder for the link.
          </p>
          <Button
            type="button"
            onClick={onResend}
            disabled={isLoading}
            size="sm"
            variant="outline"
            className="w-full rounded-lg border-destructive/30 text-destructive transition-colors hover:bg-destructive/15"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Sending…
              </>
            ) : (
              <>
                <MailCheck className="mr-1.5 h-3.5 w-3.5" />
                Resend verification email
              </>
            )}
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
  const submittingRef = useRef(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [showUnverified, setShowUnverified] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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
    if (submittingRef.current) return;
    if (!captchaToken) {
      toast.error("Complete the security check first.");
      return;
    }
    submittingRef.current = true;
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
      submittingRef.current = false;
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError("Enter both email and password.");
      return;
    }
    if (!captchaToken) {
      setFormError("Complete the security check.");
      return;
    }

    submittingRef.current = true;
    setIsLoading(true);
    setShowUnverified(false);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
        options: { captchaToken },
      });

      resetCaptcha();

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("email not confirmed")) {
          setUnverifiedEmail(trimmedEmail);
          setShowUnverified(true);
          return;
        }
        setFormError(error.message);
        return;
      }

      if (data.user && !data.user.email_confirmed_at) {
        setUnverifiedEmail(trimmedEmail);
        setShowUnverified(true);
        await supabase.auth.signOut();
        return;
      }

      toast.success("Welcome back.");
      navigateTo(router, returnUrl);
    } catch {
      setFormError("Could not sign in. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsLoading(false);
    }
  };

  if (isCheckingSession) {
    return (
      <AuthShell>
        <div className="flex flex-col items-center justify-center gap-2 pt-24 pb-14 text-muted-foreground sm:pt-28">
          <Loader2 className="h-7 w-7 animate-spin text-accent" />
          <p className="text-xs">Checking session…</p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="pt-24 pb-12 sm:pt-28">
        <Card className="rounded-2xl border-border/80 bg-card/95 p-7 shadow-2xl backdrop-blur-md transition-all duration-300 animate-in fade-in-0 slide-in-from-bottom-3 sm:p-8">
          <div className="mb-6 text-center">
            <BrandMark />
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Sign in
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Access your Cosmara bookings, transfers, and trips
            </p>
          </div>

          <GoogleSignInButton />
          <AuthDivider />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (formError) setFormError(null);
                }}
                disabled={isLoading}
                className="h-10 rounded-xl transition-shadow focus-visible:ring-accent"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-medium text-muted-foreground transition-colors hover:text-accent"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  disabled={isLoading}
                  className="h-10 rounded-xl pr-10 transition-shadow focus-visible:ring-accent"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  disabled={isLoading}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl">
              <Turnstile
                ref={turnstileRef}
                siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                onSuccess={setCaptchaToken}
                onExpire={() => setCaptchaToken(null)}
                onError={() => setCaptchaToken(null)}
                options={{ theme: "auto" }}
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive animate-in fade-in-0 slide-in-from-top-1 duration-150"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <Button
              type="submit"
              className="group/btn h-11 w-full rounded-xl bg-accent font-semibold text-accent-foreground shadow-md shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90 active:translate-y-0"
              disabled={isLoading || !captchaToken}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                </>
              )}
            </Button>
          </form>

          {showUnverified && (
            <UnverifiedWarning
              email={unverifiedEmail}
              onResend={handleResendVerification}
              isLoading={isLoading}
            />
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Need an account?{" "}
            <Link
              href="/auth/sign-up"
              className="font-semibold text-foreground underline-offset-4 transition-colors hover:text-accent hover:underline"
            >
              Create one
            </Link>
          </p>
        </Card>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthShell>
          <div className="flex justify-center pt-24 pb-12 sm:pt-28">
            <Loader2 className="h-7 w-7 animate-spin text-accent" />
          </div>
        </AuthShell>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
