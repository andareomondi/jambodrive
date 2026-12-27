"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AUTH_EVENT } from "@/lib/auth/client";

/**
 * The one place that reacts to auth changes. It refreshes server components on
 * sign-in and sign-out, so protected pages get their answer from the proxy and
 * the server, and a public page is never redirected to login by mistake.
 */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    const onChange = () => router.refresh();
    window.addEventListener(AUTH_EVENT, onChange);
    return () => window.removeEventListener(AUTH_EVENT, onChange);
  }, [router]);

  return <>{children}</>;
}
