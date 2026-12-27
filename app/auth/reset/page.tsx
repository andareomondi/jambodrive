"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api/browser";
import { AuthShell } from "@/components/auth/auth-shell";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";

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

export default function UpdatePasswordPage() {
  const router = useRouter();
  const submittingRef = useRef(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => {
      router.push("/auth/login");
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [done, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    submittingRef.current = true;
    setIsLoading(true);
    try {
      const token = new URLSearchParams(window.location.search).get("token") ?? "";
      if (!token) {
        setError("This reset link is incomplete. Request a new one.");
        return;
      }
      await apiRequest("/auth/password-reset/confirm/", {
        method: "POST",
        body: { token, password },
      });

      setDone(true);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not update password. Please try again.",
      );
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
            <div className="mb-3 flex justify-center">
              {done ? (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 border border-transparent ring-4 ring-emerald-500/10 animate-in zoom-in-75 duration-300">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
              ) : (
                <BrandMark />
              )}
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {done ? "Password updated" : "Set new password"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {done
                ? "Redirecting you to sign in…"
                : "Choose a new password for your Cosmara account"}
            </p>
          </div>

          {!done && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="password">New password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    disabled={isLoading}
                    className="h-10 rounded-xl pr-10 transition-shadow focus-visible:ring-accent"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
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
                <p className="text-xs text-muted-foreground">
                  Minimum 6 characters
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isLoading}
                  className="h-10 rounded-xl transition-shadow focus-visible:ring-accent"
                  required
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
                disabled={isLoading}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isLoading ? "Updating…" : "Update password"}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </AuthShell>
  );
}
