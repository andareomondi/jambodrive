/**
 * Results for customer-facing server actions. Next.js hides the message of an error
 * thrown from a Server Action in production, so expected failures are returned as data.
 *
 * No "use server" directive: imported by both server actions and client components.
 */

export type ActionErrorCode = "unauthenticated" | "invalid" | "unavailable" | "unexpected";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ActionErrorCode; message: string };

export class ActionError extends Error {
  readonly code: Exclude<ActionErrorCode, "unexpected">;

  constructor(code: Exclude<ActionErrorCode, "unexpected">, message: string) {
    super(message);
    this.name = "ActionError";
    this.code = code;
  }
}

const UNEXPECTED_MESSAGE = "Something went wrong on our side. Please try again in a moment.";

export async function runAction<T>(label: string, body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await body() };
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, code: error.code, message: error.message };
    console.error(`[action:${label}]`, error);
    return { ok: false, code: "unexpected", message: UNEXPECTED_MESSAGE };
  }
}
