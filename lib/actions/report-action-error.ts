import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/outcome";

type FailedResult = Extract<ActionResult<unknown>, { ok: false }>;

/**
 * Shows a failed action result as a toast. A signed-out customer gets a "Sign in"
 * button that returns them to the page they were on. Call it only in the browser.
 */
export function reportActionError(result: FailedResult, fallback = "Something went wrong. Please try again.") {
  const message = result.message || fallback;

  if (result.code === "unauthenticated") {
    const returnUrl = `${window.location.pathname}${window.location.search}`;
    toast.error(message, {
      duration: 9000,
      action: {
        label: "Sign in",
        onClick: () => {
          window.location.assign(`/auth/login?returnUrl=${encodeURIComponent(returnUrl)}`);
        },
      },
    });
    return;
  }

  toast.error(message);
}

/**
 * Used with `.catch(connectionFailure)` when the request never reaches the server
 * (offline, or the connection drops), so the caller handles it like any other failure.
 */
export function connectionFailure(): FailedResult {
  return {
    ok: false,
    code: "unexpected",
    message: "Could not reach Cosmara. Check your connection and try again.",
  };
}
