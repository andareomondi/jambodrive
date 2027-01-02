"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ApiError, apiRequest } from "@/lib/api/browser";
import { AuthShell } from "@/components/auth/auth-shell";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, ArrowLeft, Loader2, Mail, Send } from "lucide-react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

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

// Must match RESET_COOLDOWN in the backend (apps/accounts/services.py).
const RESEND_COOLDOWN_SECONDS = 60;

export default function ForgotPasswordPage() {
  const turnstileRef = useRef<TurnstileInstance>(null);
  const submittingRef = useRef(false);

  const [email, setEmail] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // Counts down once per second after a reset email is requested.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resetCaptcha = () => {
    setCaptchaToken(null);
    turnstileRef.current?.reset();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter your email address.");
      return;
    }
    if (!captchaToken) {
      setError("Complete the security check.");
      return;
    }

    submittingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      await apiRequest("/auth/password-reset/", {
        method: "POST",
        body: { email: trimmedEmail, captcha_token: captchaToken },
      });

      resetCaptcha();

      setCooldown(RESEND_COOLDOWN_SECONDS);
      setSubmitted(true);
    } catch (err) {
      resetCaptcha();
      setError(err instanceof ApiError ? err.message : "Could not send reset email. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="pt-24 pb-12 sm:pt-28">
        <Card className="rounded-2xl border-border/80 bg-card/95 p-7 shadow-2xl backdrop-blur-md transition-all duration-300 animate-in fade-in-0 slide-in-from-bottom-3 sm:p-8">
          <div className="mb-6 text-center">
            <BrandMark />
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {submitted ? "Check your email" : "Reset password"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {submitted
                ? `Reset instructions sent to ${email}`
                : "Enter your account email to receive a password reset link"}
            </p>
          </div>

          {submitted ? (
            <div className="space-y-4 animate-in fade-in-0 slide-in-from-bottom-2 duration-200">
              <div className="flex items-start gap-3 rounded-xl border border-accent/25 bg-accent/10 p-4">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Follow the link in your email to set a new password. Reset
                  links expire after 1 hour.
                </p>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                {cooldown > 0
                  ? `You can request another link in ${cooldown}s.`
                  : "Didn't get it? You can request another link now."}
              </p>
              <Button
                type="button"
                onClick={() => setSubmitted(false)}
                disabled={cooldown > 0}
                variant="outline"
                className="h-10 w-full rounded-xl"
              >
                {cooldown > 0 ? `Send again in ${cooldown}s` : "Send again"}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setEmail("");
                  setCooldown(0);
                }}
                variant="ghost"
                className="h-10 w-full rounded-xl"
              >
                Use another email
              </Button>
            </div>
          ) : (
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
                    if (error) setError(null);
                  }}
                  disabled={isLoading}
                  className="h-10 rounded-xl transition-shadow focus-visible:ring-accent"
                  required
                />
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

              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive animate-in fade-in-0 slide-in-from-top-1 duration-150"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                className="h-11 w-full rounded-xl bg-accent font-semibold text-accent-foreground shadow-md shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90 active:translate-y-0"
                disabled={isLoading || !captchaToken || cooldown > 0}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : cooldown > 0 ? (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Send again in {cooldown}s
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Send reset link
                  </>
                )}
              </Button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link
              href="/auth/login"
              className="group/back inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover/back:-translate-x-0.5" />
              Back to sign in
            </Link>
          </div>
        </Card>
      </div>
    </AuthShell>
  );
}
