import { escapeHtml, sendEmail } from "@/lib/email/resend";

/** Every new booking, enquiry and payment is copied to this inbox. */
export const TEAM_INBOX = "cosmaragroup@gmail.com";

export interface TeamAlert {
  /** Unique per event, so a retry can never send the same alert twice. */
  key: string;
  subject: string;
  lines: [label: string, value: string][];
}

/**
 * Emails the team about a booking, enquiry or payment. It never throws: the booking is
 * already saved by the time this runs, so a failed email is logged rather than shown as
 * a failed booking.
 */
export async function notifyTeam(alert: TeamAlert): Promise<void> {
  try {
    const rows = alert.lines
      .map(
        ([label, value]) =>
          `<tr><td style="padding:6px 16px 6px 0;color:#666;vertical-align:top">${escapeHtml(label)}</td>` +
          `<td style="padding:6px 0;font-weight:600;color:#222">${escapeHtml(value)}</td></tr>`,
      )
      .join("");
    const html =
      `<div style="font-family:Arial,sans-serif">` +
      `<h2 style="margin:0 0 16px;color:#222">${escapeHtml(alert.subject)}</h2>` +
      `<table style="border-collapse:collapse">${rows}</table></div>`;
    const text = [alert.subject, "", ...alert.lines.map(([label, value]) => `${label}: ${value}`)].join("\n");

    await sendEmail({
      idempotencyKey: `team-${alert.key}`,
      to: TEAM_INBOX,
      subject: alert.subject,
      html,
      text,
    });
  } catch (error) {
    console.error(`[team-alerts] ${alert.key} could not be emailed to the team:`, error);
  }
}
