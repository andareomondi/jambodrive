"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { Card } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api/browser";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

/** The page the verification email links to. It confirms the token once and shows the result. */
export default function VerifyEmailPage() {
  const [state, setState] = useState<"working" | "done" | "failed">("working");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    if (!token) {
      setState("failed");
      setMessage("This verification link is incomplete. Request a new one.");
      return;
    }
    apiRequest("/auth/verify-email/", { method: "POST", body: { token } })
      .then(() => setState("done"))
      .catch((err) => {
        setState("failed");
        setMessage(err instanceof ApiError ? err.message : "We could not verify your email.");
      });
  }, []);

  return (
    <AuthShell>
      <div className="pt-24 pb-12 sm:pt-28">
        <Card className="rounded-2xl border-border/80 bg-card/95 p-7 text-center shadow-2xl backdrop-blur-md sm:p-8">
          {state === "working" && (
            <>
              <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-muted-foreground" />
              <h1 className="font-display text-2xl font-semibold text-foreground">Verifying your email</h1>
            </>
          )}
          {state === "done" && (
            <>
              <CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-emerald-500" />
              <h1 className="font-display text-2xl font-semibold text-foreground">Email verified</h1>
              <p className="mt-2 text-sm text-muted-foreground">You can now sign in to your account.</p>
              <Link href="/auth/login" className="mt-6 inline-block font-semibold text-accent hover:underline">
                Go to sign in
              </Link>
            </>
          )}
          {state === "failed" && (
            <>
              <AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive" />
              <h1 className="font-display text-2xl font-semibold text-foreground">Link not valid</h1>
              <p className="mt-2 text-sm text-muted-foreground">{message}</p>
              <Link href="/auth/login" className="mt-6 inline-block font-semibold text-accent hover:underline">
                Back to sign in
              </Link>
            </>
          )}
        </Card>
      </div>
    </AuthShell>
  );
}
