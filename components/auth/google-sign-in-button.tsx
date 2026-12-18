"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="mr-2 h-4 w-4">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.6 14.6 2.7 12 2.7 6.9 2.7 2.7 6.9 2.7 12s4.2 9.3 9.3 9.3c5.4 0 8.9-3.8 8.9-9.1 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

/**
 * Starts Google sign-in. Google returns to /auth/callback, which then sends the
 * visitor to the page they came from (such as an unfinished booking).
 */
export function GoogleSignInButton({
  label = "Continue with Google",
}: {
  label?: string;
}) {
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const returnUrl = params.get("returnUrl");
      const callback = new URL("/auth/callback", window.location.origin);
      if (returnUrl) callback.searchParams.set("next", returnUrl);

      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback.toString() },
      });
      if (error) throw error;
      // The browser leaves the page here, so there is nothing more to do.
    } catch {
      toast.error("Could not start Google sign-in. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={isLoading}
      className="h-11 w-full rounded-xl border-border/80 bg-background font-semibold shadow-none transition-colors hover:bg-secondary/60"
    >
      {isLoading ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <GoogleMark />
      )}
      {label}
    </Button>
  );
}

export function AuthDivider() {
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      <span>or continue with email</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
