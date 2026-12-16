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
}

const CONTACT_INBOX = "cosmaragroup@gmail.com";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function submitContactMessage(
  input: ContactMessageInput,
): Promise<ActionResult<{ id: number }>> {
  return runAction("submitContactMessage", async () => {
    const name = clean(input?.name, 120);
    const email = clean(input?.email, 254).toLowerCase();
    const subject = clean(input?.subject, 200);
    const message = clean(input?.message, 2000);

    if (name.length < 2) throw new ActionError("invalid", "Please enter your name.");
    if (!EMAIL_PATTERN.test(email)) throw new ActionError("invalid", "Please enter a valid email address.");
    if (subject.length < 2) throw new ActionError("invalid", "Please enter a subject.");
    if (message.length < 5) throw new ActionError("invalid", "Please enter a message.");

    // The table has no name or email columns, so the sender details are stored in the message text.
    const storedMessage = `From: ${name} <${email}>\n\n${message}`;

    const saved = await createSupportRequest({
      subject,
      category: "contact_form",
      message: storedMessage,
    });

    try {
      await sendEmail({
        idempotencyKey: `contact-${saved.id}-${randomUUID()}`,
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

    return { id: saved.id };
  });
}
