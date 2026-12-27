"use client";

import { apiRequest } from "@/lib/api/browser";

/** Dispatched on window whenever the signed-in state changes in this tab. */
export const AUTH_EVENT = "cosmara:auth";

export type AuthChange = "signed-in" | "signed-out";

export function notifyAuthChanged(change: AuthChange) {
  window.dispatchEvent(new CustomEvent<AuthChange>(AUTH_EVENT, { detail: change }));
}

export async function signOut() {
  try {
    await apiRequest<void>("/auth/logout/", { method: "POST" });
  } finally {
    notifyAuthChanged("signed-out");
  }
}
