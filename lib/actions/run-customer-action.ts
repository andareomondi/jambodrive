import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/outcome";

type FailedResult = Extract<ActionResult<unknown>, { ok: false }>;

/**
 * Calls a customer-facing server action. Returns its data, or null after showing the
 * failure as a toast. A signed-out customer gets a "Sign in" button that returns them here.
 */
export async function runCustomerAction<T>(call: () => Promise<ActionResult<T>>): Promise<T | null> {
  const result = await call().catch(connectionFailure);
  if (result.ok) return result.data;

  if (result.code !== "unauthenticated") {
    toast.error(result.message);
    return null;
  }

  const returnUrl = `${window.location.pathname}${window.location.search}`;
  toast.error(result.message, {
    duration: 9000,
    action: {
      label: "Sign in",
      onClick: () => window.location.assign(`/auth/login?returnUrl=${encodeURIComponent(returnUrl)}`),
    },
  });
  return null;
}

/** The request never reached the server: offline, or the connection dropped. */
function connectionFailure(): FailedResult {
  return {
    ok: false,
    code: "unexpected",
    message: "Could not reach Cosmara. Check your connection and try again.",
  };
}
