import { escapeHtml } from "@/lib/email/resend";
import { surfaceUrl } from "@/lib/routing/surfaces";

/**
 * Payment confirmation emails. Called only after a payment has been verified
 * and recorded, so an email always means money has actually been received.
 * A failed send is logged and never fails the M-Pesa callback: the payment is
 * already saved, and the email can be re-sent from the admin area.
 */

const KES = (amount: number | null | undefined) =>
  `KSh ${Number(amount ?? 0).toLocaleString("en-KE")}`;

export function layout(title: string, rows: [string, string][], footer: string, intro?: string) {
  const rowHtml = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 0;color:#666">${escapeHtml(label)}</td><td style="padding:6px 0;text-align:right"><strong>${escapeHtml(value)}</strong></td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:12px;padding:28px">
<h1 style="margin:0 0 16px;font-size:20px;color:#111">${escapeHtml(title)}</h1>
${intro ? `<p style="margin:0 0 16px;line-height:1.6;color:#444">${escapeHtml(intro)}</p>` : ""}
<table style="width:100%;border-collapse:collapse;font-size:14px">${rowHtml}</table>
<p style="margin:24px 0 0;font-size:13px;color:#666">${escapeHtml(footer)}</p>
</div></body></html>`;
  const text = [title, "", ...(intro ? [intro, ""] : []), ...rows.map(([l, v]) => `${l}: ${v}`), "", footer].join("\n");
  return { html, text };
}

export const FOOTER = `Questions? Reply to this email or visit ${surfaceUrl("main", "/contact")}.`;
