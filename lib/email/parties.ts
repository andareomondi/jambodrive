import { sendEmail } from "@/lib/email/resend";
import { layout, FOOTER } from "@/lib/email/receipts";
import { notifyTeam, TEAM_INBOX } from "@/lib/notifications/team-alerts";

export interface Recipient {
  email: string | null | undefined;
  name?: string | null;
}

export type Facts = [label: string, value: string][];

export interface EventNotice {
  /** Unique per event. Customer, partner and team copies each derive a key from it. */
  key: string;
  /** Short name of what happened, shown to the team first, e.g. "Booking cancelled". */
  event: string;
  /** Subject and heading for the customer or partner. */
  subject: string;
  /** One sentence explaining what happened, for the customer or partner. */
  message: string;
  /** Facts the customer and team see. Keep private data (phone, ID, payment details) out. */
  facts: Facts;
  /** Extra facts only the partner and team see, such as a partner's payout. */
  partnerFacts?: Facts;
  customer?: Recipient | null;
  partner?: Recipient | null;
}

function partyLine(label: string, recipient: Recipient | null | undefined): [string, string] | null {
  if (!recipient?.email) return null;
  const name = recipient.name?.trim();
  return [label, name ? `${name} <${recipient.email}>` : recipient.email];
}

/**
 * Sends one event to everyone it concerns. The team always receives a copy, laid out the same
 * way for every event, so the inbox reads consistently. Customer and partner receive a branded
 * email. Each send has its own idempotency key, so a retry never sends a duplicate.
 * This never throws: the action has already succeeded by the time these run.
 */
export async function notifyEvent(notice: EventNotice): Promise<void> {
  const reference = notice.key.split(":").pop()?.slice(0, 8).toUpperCase() ?? "";

  const toParty = async (recipient: Recipient | null | undefined, role: "customer" | "partner", extra: Facts = []) => {
    if (!recipient?.email) return;
    const greeting = recipient.name ? `Hello ${recipient.name},` : "Hello,";
    const { html, text } = layout(
      notice.subject,
      [["Reference", reference], ...notice.facts, ...extra],
      FOOTER,
      `${greeting} ${notice.message}`,
    );
    await sendEmail({
      idempotencyKey: `${notice.key}:${role}`,
      to: recipient.email,
      subject: notice.subject,
      html,
      text,
    }).catch((error: unknown) => {
      console.error(`[notify] ${notice.key} could not be emailed to the ${role}:`, error);
    });
  };

  await Promise.all([toParty(notice.customer, "customer"), toParty(notice.partner, "partner", notice.partnerFacts)]);

  const teamLines: Facts = [
    ["Event", notice.event],
    ["Reference", reference],
    ...[partyLine("Customer", notice.customer), partyLine("Partner", notice.partner)].filter(
      (line): line is [string, string] => line !== null,
    ),
    ...notice.facts,
    ...(notice.partnerFacts ?? []),
  ];
  await notifyTeam({ key: notice.key, subject: `[Cosmara] ${notice.event} — ${reference}`, lines: teamLines });
}

export { TEAM_INBOX };
