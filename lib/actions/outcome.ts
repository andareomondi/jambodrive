/**
 * Results for server actions that customers see.
 *
 * Next.js replaces the message of any error thrown from a Server Action with a
 * generic one in production ("An error occurred in the Server Components
 * render…"). So an expected failure, such as "Please sign in" or "Enter a valid
 * phone number", must be returned as data, not thrown. Unexpected failures
 * (database or network errors) are logged on the server and reported with a
 * safe message, so internal details never reach the browser.
 *
 * This file has no "use server" directive, so it can be imported by both the
 * server actions and the client components.
 */

export type ActionErrorCode =
  /** The person has no session. The UI offers a sign-in link. */
  | "unauthenticated"
  /** The input did not pass validation. The message says what to fix. */
  | "invalid"
  /** The record or route is no longer available. */
  | "unavailable"
  /** Something failed on our side. The message is safe to show as is. */
  | "unexpected";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ActionErrorCode; message: string };

/** Throw this inside an action body to send a message to the customer. */
export class ActionError extends Error {
  readonly code: ActionErrorCode;

  constructor(code: Exclude<ActionErrorCode, "unexpected">, message: string) {
    super(message);
    this.name = "ActionError";
    this.code = code;
  }
}

const UNEXPECTED_MESSAGE = "Something went wrong on our side. Please try again in a moment.";

/**
 * Runs an action body and turns the outcome into a result. ActionError messages
 * are returned as they are. Anything else is logged with the action's label and
 * replaced by a generic message.
 */
export async function runAction<T>(label: string, body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await body() };
  } catch (error) {
    if (error instanceof ActionError) {
      return { ok: false, code: error.code, message: error.message };
    }
    console.error(`[action:${label}] unexpected error`, error);
    return { ok: false, code: "unexpected", message: UNEXPECTED_MESSAGE };
  }
}
