"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { cn } from "@/lib/utils";
import {
  GoogleSignInButton,
  AuthDivider,
} from "@/components/auth/google-sign-in-button";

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

function getPasswordStrength(password: string) {
  if (!password) return { score: 0, label: "" };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: "Weak" };
  if (score === 2) return { score: 2, label: "Fair" };
  if (score === 3) return { score: 3, label: "Good" };
  return { score: 4, label: "Strong" };
}

export default function SignUpPage() {
  const router = useRouter();
  const turnstileRef = useRef<TurnstileInstance>(null);
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    agreeTerms: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = getPasswordStrength(formData.password);

  const resetCaptcha = () => {
    setCaptchaToken(null);
    turnstileRef.current?.reset();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    const trimmedName = formData.fullName.trim();
    const trimmedEmail = formData.email.trim();

    if (
      !trimmedName ||
      !trimmedEmail ||
      !formData.password ||
      !formData.confirmPassword
    ) {
      setError("Please fill in all fields.");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!formData.agreeTerms) {
      setError("You must agree to the terms and privacy policy.");
      return;
    }
    if (!captchaToken) {
      setError("Complete the security check.");
      return;
    }

    submittingRef.current = true;
    setIsLoading(true);
    try {
      const supabase = createClient();

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: formData.password,
        options: {
          data: { full_name: trimmedName },
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=/dashboard`,
          captchaToken,
        },
      });

      resetCaptcha();

      if (signUpError) {
        const msg = signUpError.message.toLowerCase();
        setError(
          msg.includes("already registered")
            ? "An account with this email already exists. Sign in instead."
            : signUpError.message,
        );
        return;
      }

      if (data?.user && !data.user.identities?.length) {
        setError("An account with this email already exists. Sign in instead.");
        return;
      }

      router.push(
        `/auth/sign-up-success?email=${encodeURIComponent(trimmedEmail)}`,
      );
    } catch {
      resetCaptcha();
      setError("Could not create account. Please try again.");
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
              Create an account
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage vehicle bookings, airport transfers, and trip history
            </p>
          </div>

          <GoogleSignInButton label="Sign up with Google" />
          <AuthDivider />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Jane Doe"
                value={formData.fullName}
                onChange={handleChange}
                disabled={isLoading}
                className="h-10 rounded-xl transition-shadow focus-visible:ring-accent"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                disabled={isLoading}
                className="h-10 rounded-xl transition-shadow focus-visible:ring-accent"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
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

              {formData.password.length > 0 ? (
                <div className="space-y-1.5 pt-1 animate-in fade-in-0 duration-150">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={cn(
                          "h-1.5 rounded-full transition-all duration-300",
                          strength.score >= level
                            ? strength.score <= 1
                              ? "bg-destructive"
                              : strength.score === 2
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                            : "bg-muted",
                        )}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Strength:{" "}
                    <span className="font-medium text-foreground">
                      {strength.label}
                    </span>{" "}
                    · Minimum 6 characters
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Minimum 6 characters
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  disabled={isLoading}
                  className="h-10 rounded-xl pr-10 transition-shadow focus-visible:ring-accent"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={
                    showConfirm
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  aria-pressed={showConfirm}
                  disabled={isLoading}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-1">
              <Checkbox
                id="agreeTerms"
                checked={formData.agreeTerms}
                onCheckedChange={(checked) => {
                  setFormData((prev) => ({
                    ...prev,
                    agreeTerms: Boolean(checked),
                  }));
                  if (error) setError(null);
                }}
                disabled={isLoading}
                className="mt-0.5"
              />
              <Label
                htmlFor="agreeTerms"
                className="cursor-pointer text-xs leading-relaxed text-muted-foreground"
              >
                I accept the{" "}
                <Link
                  href="/terms"
                  className="font-medium text-foreground underline-offset-4 transition-colors hover:text-accent hover:underline"
                >
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link
                  href="/privacy"
                  className="font-medium text-foreground underline-offset-4 transition-colors hover:text-accent hover:underline"
                >
                  Privacy Policy
                </Link>
              </Label>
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
              className="group/btn h-11 w-full rounded-xl bg-accent font-semibold text-accent-foreground shadow-md shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90 active:translate-y-0"
              disabled={isLoading || !captchaToken}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating account…
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already registered?{" "}
            <Link
              href="/auth/login"
              className="font-semibold text-foreground underline-offset-4 transition-colors hover:text-accent hover:underline"
            >
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </AuthShell>
  );
}
