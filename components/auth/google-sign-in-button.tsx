"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api/browser";
import { notifyAuthChanged } from "@/lib/auth/client";
import { safeRedirectTarget } from "@/lib/auth/safe-redirect";
import { ROOT_HOST } from "@/lib/routing/surfaces";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (r: { credential: string }) => void }) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const GIS_SRC = "https://accounts.google.com/gsi/client";

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="mr-2 h-4 w-4">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * Google sign-in. Google's button returns an ID token, which the backend verifies and
 * turns into a Cosmara session. The visitor then goes back to where they were.
 */
export function GoogleSignInButton({
  label = "Continue with Google",
}: {
  label?: string;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const buttonRef = useRef<HTMLDivElement>(null);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) return;

    const onLoad = () => {
      if (!window.google || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          setIsLoading(true);
          try {
            await apiRequest("/auth/google/", { method: "POST", body: { id_token: credential } });
            notifyAuthChanged("signed-in");
            const params = new URLSearchParams(window.location.search);
            const target = safeRedirectTarget(params.get("returnUrl"), "/dashboard", ROOT_HOST);
            router.push(target);
          } catch {
            toast.error("Could not sign in with Google. Please try again.");
            setIsLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        width: 320,
      });
      setReady(true);
    };

    if (window.google) {
      onLoad();
      return;
    }
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.onload = onLoad;
    document.head.appendChild(script);
  }, [clientId, router]);

  if (!clientId) {
    return (
      <Button type="button" variant="outline" disabled className="h-11 w-full rounded-xl">
        {label}
      </Button>
    );
  }

  return (
    <div className="relative flex min-h-11 w-full justify-center">
      {!ready && (
        <Button type="button" variant="outline" disabled className="h-11 w-full rounded-xl">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {label}
        </Button>
      )}
      <div ref={buttonRef} className={isLoading ? "pointer-events-none opacity-60" : ""} />
    </div>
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
