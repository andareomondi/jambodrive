"use server";

import { randomUUID } from "node:crypto";
import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { createSupportRequest } from "@/lib/services/support";
import { escapeHtml, sendEmail } from "@/lib/email/resend";

export interface ContactMessageInput {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
  captchaToken: string;
}

const CONTACT_INBOX = "cosmaragroup@gmail.com";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Confirms a Turnstile token with Cloudflare. Tokens are single-use and expire quickly. */
async function verifyCaptcha(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error("TURNSTILE_SECRET_KEY is not configured.");

  const response = await fetch(TURNSTILE_VERIFY_URL, {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return false;

  const result = (await response.json()) as { success?: boolean };
  return result.success === true;
}

export async function submitContactMessage(
  input: ContactMessageInput,
): Promise<ActionResult<{ saved: true }>> {
  return runAction("submitContactMessage", async () => {
    const name = clean(input?.name, 120);
    const email = clean(input?.email, 254).toLowerCase();
    const subject = clean(input?.subject, 200);
    const message = clean(input?.message, 2000);

    // Honeypot filled in: a bot. Report success without saving or emailing anything.
    if (clean(input?.website, 200) !== "") return { saved: true as const };

    const captchaToken = clean(input?.captchaToken, 2048);
    if (!captchaToken) throw new ActionError("invalid", "Please complete the security check.");
    if (!(await verifyCaptcha(captchaToken))) {
      throw new ActionError("invalid", "The security check failed. Please try again.");
    }

    if (name.length < 2) throw new ActionError("invalid", "Please enter your name.");
    if (!EMAIL_PATTERN.test(email)) throw new ActionError("invalid", "Please enter a valid email address.");
    if (subject.length < 2) throw new ActionError("invalid", "Please enter a subject.");
    if (message.length < 5) throw new ActionError("invalid", "Please enter a message.");

    // The table has no name or email columns, so the sender details are stored in the message text.
    const storedMessage = `From: ${name} <${email}>\n\n${message}`;

    await createSupportRequest({
      subject,
      category: "contact_form",
      message: storedMessage,
    });

    try {
      await sendEmail({
        idempotencyKey: `contact-${randomUUID()}`,
        to: CONTACT_INBOX,
        subject: `Website enquiry: ${subject}`,
        html: [
          `<p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</p>`,
          `<p><strong>Subject:</strong> ${escapeHtml(subject)}</p>`,
          `<p style="white-space:pre-wrap">${escapeHtml(message)}</p>`,
        ].join(""),
        text: `From: ${name} <${email}>\nSubject: ${subject}\n\n${message}`,
      });
    } catch (error) {
      // The message is already saved, so the visitor's submission is not lost.
      console.error("[action:submitContactMessage] email failed", error);
    }

    return { saved: true };
  });
}
