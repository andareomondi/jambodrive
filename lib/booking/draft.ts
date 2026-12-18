"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Keeps a half-finished booking on this device while the customer signs in, so they
 * come back to the same step with their answers. Drafts expire after 7 days. Storage can
 * be blocked (private windows, some in-app browsers), so every access is guarded.
 */

const PREFIX = "cosmara:draft:";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredDraft<T> {
  savedAt: number;
  value: T;
}

export function saveDraft<T>(key: string, value: T): void {
  try {
    const stored: StoredDraft<T> = { savedAt: Date.now(), value };
    window.localStorage.setItem(PREFIX + key, JSON.stringify(stored));
  } catch {
    // Storage unavailable: the customer can still sign in, they just retype.
  }
}

export function loadDraft<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const stored = JSON.parse(raw) as StoredDraft<T>;
    if (!stored || Date.now() - stored.savedAt > MAX_AGE_MS) return null;
    return stored.value;
  } catch {
    return null;
  }
}

export function clearDraft(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // Nothing to clear.
  }
}

/**
 * Reads a saved draft once, after the first render, so the server and the first client
 * render always match (no hydration mismatch). `apply` is always called exactly once:
 * with the draft, or with null when there is none.
 */
export function useRestoreDraft<T>(key: string, apply: (draft: T | null) => void): void {
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      apply(loadDraft<T>(key));
    });
    return () => {
      active = false;
    };
    // apply is intentionally read once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/**
 * Call before a booking is sent. A signed-in customer carries on. A signed-out customer
 * has their draft saved and is sent to sign in; on return the form restores the draft.
 * Returns true only when the caller should continue.
 */
export async function continueOrSignIn<T>(key: string, draft: T, returnPath: string): Promise<boolean> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) return true;
  } catch {
    // If we cannot check, send them to sign in: that is the safe default.
  }
  saveDraft(key, draft);
  // A full page load (not a client route) so the login page reads returnUrl on the server.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `/auth/login?returnUrl=${encodeURIComponent(returnPath)}`;
  return false;
}
