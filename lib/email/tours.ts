import { escapeHtml, sendEmail } from "@/lib/email/resend";
import { surfaceUrl } from "@/lib/routing/surfaces";

export async function sendTourRequestReceived(input: {
  id: string;
  title: string;
  name: string;
  email: string;
  travelDate: string;
  groupSize: number;
}) {
  const reference = input.id.slice(0, 8).toUpperCase();
  const date = new Date(`${input.travelDate}T12:00:00`).toLocaleDateString(
    "en-KE",
    { day: "numeric", month: "long", year: "numeric" },
  );
  const safeName = escapeHtml(input.name);
  const safeTitle = escapeHtml(input.title);
  const safeDate = escapeHtml(date);
  const contactUrl = surfaceUrl("main", "/contact");
  const subject = `We received your tour request — ${reference}`;
  const text = [
    `Hello ${input.name},`,
    "",
    "Thank you for your tour request. We have received it and our team will be in touch to align the itinerary and remaining details.",
    "",
    `Tour: ${input.title}`,
    `Preferred date: ${date}`,
    `Group size: ${input.groupSize}`,
    `Reference: ${reference}`,
    "",
    "No booking or payment has been made yet. Once the itinerary and final amount are agreed, our team will guide you through payment.",
    "",
    `Questions? Contact us at ${contactUrl}.`,
    "Cosmara",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#222">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:16px;padding:32px">
<p style="margin:0 0 12px;color:#8b6b45;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Cosmara tours</p>
<h1 style="margin:0 0 16px;font-size:26px">We have your request, ${safeName}.</h1>
<p style="line-height:1.6;color:#555">Thanks for reaching out. Our team will contact you to align your itinerary and the remaining details.</p>
<div style="margin:24px 0;padding:18px;border-radius:12px;background:#f7f5f0">
<p style="margin:0 0 8px"><strong>Tour:</strong> ${safeTitle}</p>
<p style="margin:0 0 8px"><strong>Preferred date:</strong> ${safeDate}</p>
<p style="margin:0 0 8px"><strong>Group size:</strong> ${input.groupSize}</p>
<p style="margin:0"><strong>Reference:</strong> ${reference}</p>
</div>
<p style="line-height:1.6;color:#555">No booking or payment has been made yet. Once the itinerary and final amount are agreed, our team will guide you through payment.</p>
<p style="margin:24px 0 0;color:#666;font-size:13px">Questions? <a href="${escapeHtml(contactUrl)}" style="color:#8b6b45">Contact our team</a>.</p>
</div></body></html>`;

  await sendEmail({
    idempotencyKey: `tour-request-received:${input.id}`,
    to: input.email,
    subject,
    html,
    text,
  });
}
