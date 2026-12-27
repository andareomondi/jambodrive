"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AUTH_EVENT, type AuthChange } from "@/lib/auth/client";

/** Sends the tab to sign-in when the user signs out here. */
export function AuthGuard() {
  const router = useRouter();

  useEffect(() => {
    const onChange = (event: Event) => {
      if ((event as CustomEvent<AuthChange>).detail === "signed-out") {
        router.replace("/auth/login");
      }
    };
    window.addEventListener(AUTH_EVENT, onChange);
    return () => window.removeEventListener(AUTH_EVENT, onChange);
  }, [router]);

  return null;
}
