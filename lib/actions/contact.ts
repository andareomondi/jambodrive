"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";

export interface ContactMessageInput {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
  captchaToken: string;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Sends a website contact message. The backend checks the honeypot and Turnstile, validates
 * the fields, stores the message and emails the team. A filled honeypot gets a silent success.
 */
export async function submitContactMessage(
  input: ContactMessageInput,
): Promise<ActionResult<{ saved: true }>> {
  return runAction("submitContactMessage", async () => {
    const website = clean(input?.website, 200);
    if (website !== "") return { saved: true as const };

    try {
      await apiFetch("/contact/", {
        method: "POST",
        body: {
          name: clean(input?.name, 120),
          email: clean(input?.email, 254).toLowerCase(),
          subject: clean(input?.subject, 200),
          message: clean(input?.message, 2000),
          captcha_token: clean(input?.captchaToken, 2048),
          website,
        },
      });
    } catch (err) {
      if (err instanceof ApiError) throw new ActionError("invalid", err.message);
      throw err;
    }
    return { saved: true as const };
  });
}
