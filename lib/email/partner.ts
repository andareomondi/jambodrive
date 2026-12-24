import { escapeHtml, sendEmail } from "@/lib/email/resend";
import { notifyTeam } from "@/lib/notifications/team-alerts";
import { surfaceUrl } from "@/lib/routing/surfaces";

interface SubmittedCar {
  manufacturer: string;
  model: string;
  year: number;
  payoutPerDay: number;
}

/**
 * Sent once when a partner submits. Both the applicant and the Cosmara team inbox get it,
 * so nothing waits in the dashboard unseen.
 */
export async function sendPartnerSubmittedEmails(input: {
  applicationId: string;
  firstName: string;
  email: string;
  cars: SubmittedCar[];
}): Promise<void> {
  const reference = input.applicationId.slice(0, 8).toUpperCase();
  const carLines = input.cars.map(
    (car) => `${car.year} ${car.manufacturer} ${car.model} at KSh ${car.payoutPerDay.toLocaleString("en-KE")} per day`,
  );
  const dashboardUrl = surfaceUrl("main", "/dashboard/partner");

  const text = [
    `Hello ${input.firstName},`,
    "",
    "Thank you for offering your car(s) to Cosmara. We have received your request and our team will review it.",
    "Nothing is listed for hire until your request is approved.",
    "",
    ...carLines.map((line) => `- ${line}`),
    "",
    `Reference: ${reference}`,
    `Track your request: ${dashboardUrl}`,
    "",
    "Cosmara",
  ].join("\n");

  const carItems = carLines.map((line) => `<li style="margin:0 0 6px">${escapeHtml(line)}</li>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#222">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:16px;padding:32px">
<p style="margin:0 0 12px;color:#8b6b45;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Cosmara partners</p>
<h1 style="margin:0 0 16px;font-size:24px">We have your request, ${escapeHtml(input.firstName)}.</h1>
<p style="line-height:1.6;color:#555">Our team will review the car details and photos. Nothing is listed for hire until your request is approved.</p>
<ul style="padding-left:20px;color:#333">${carItems}</ul>
<p style="margin:16px 0 0;color:#666">Reference: <strong>${reference}</strong></p>
<p style="margin:16px 0 0"><a href="${escapeHtml(dashboardUrl)}" style="color:#8b6b45">Open your partner dashboard</a></p>
</div></body></html>`;

  await sendEmail({
    idempotencyKey: `partner-submitted-client:${input.applicationId}`,
    to: input.email,
    subject: `We received your car partner request — ${reference}`,
    html,
    text,
  }).catch((error: unknown) => {
    console.error(`[partner] submission email to applicant failed (${reference}):`, error);
  });

  await notifyTeam({
    key: `partner-submitted:${input.applicationId}`,
    subject: `New car partner request — ${reference}`,
    lines: [
      ["Applicant", input.firstName],
      ["Email", input.email],
      ["Cars", String(input.cars.length)],
      ...carLines.map((line, index) => [`Car ${index + 1}`, line] as [string, string]),
    ],
  });
}

/** Sent to the applicant when an admin approves or rejects the request. */
export async function sendPartnerDecisionEmail(input: {
  applicationId: string;
  firstName: string;
  email: string;
  decision: "approved" | "rejected";
  notes: string | null;
}): Promise<void> {
  const reference = input.applicationId.slice(0, 8).toUpperCase();
  const approved = input.decision === "approved";
  const subject = approved
    ? `Your cars are approved for hire — ${reference}`
    : `Update on your car partner request — ${reference}`;
  const intro = approved
    ? "Good news: your car(s) have been approved and are now listed for hire. You can follow their bookings in your partner dashboard."
    : "Thank you for applying. After review we are not able to list your car(s) at this time.";
  const notes = input.notes?.trim() ? `Note from our team: ${input.notes.trim()}` : null;
  const dashboardUrl = surfaceUrl("main", "/dashboard/partner");

  const text = [`Hello ${input.firstName},`, "", intro, ...(notes ? ["", notes] : []), "", `Reference: ${reference}`, `Partner dashboard: ${dashboardUrl}`, "", "Cosmara"].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#222">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:16px;padding:32px">
<h1 style="margin:0 0 16px;font-size:24px">${escapeHtml(subject)}</h1>
<p style="line-height:1.6;color:#555">Hello ${escapeHtml(input.firstName)}, ${escapeHtml(intro)}</p>
${notes ? `<p style="line-height:1.6;color:#555">${escapeHtml(notes)}</p>` : ""}
<p style="margin:16px 0 0;color:#666">Reference: <strong>${reference}</strong></p>
<p style="margin:16px 0 0"><a href="${escapeHtml(dashboardUrl)}" style="color:#8b6b45">Open your partner dashboard</a></p>
</div></body></html>`;

  await sendEmail({
    idempotencyKey: `partner-decision:${input.applicationId}:${input.decision}`,
    to: input.email,
    subject,
    html,
    text,
  }).catch((error: unknown) => {
    console.error(`[partner] decision email failed (${reference}):`, error);
  });
}


export interface PartnerBookingNotice {
  bookingId: string;
  partnerName: string;
  partnerEmail: string;
  carName: string;
  payoutPerDay: number;
  pickupDate: string;
  returnDate: string;
  pickupLocation: string;
  returnLocation: string;
  days: number;
  paymentMode: "Pay now" | "Pay later (in person)";
}

/**
 * Tells a partner that one of their cars has been booked. It deliberately carries no renter
 * name, phone or email: the partner sees only the car, dates, locations, mode and their payout.
 */
export async function sendPartnerBookingNotice(input: PartnerBookingNotice): Promise<void> {
  const reference = input.bookingId.slice(0, 8).toUpperCase();
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });
  const days = Math.max(1, input.days);
  const payout = input.payoutPerDay * days;
  const payoutText = `KSh ${Math.round(payout).toLocaleString("en-KE")}`;
  const subject = `${input.carName} has been booked — ${reference}`;
  const details: [string, string][] = [
    ["Car", input.carName],
    ["Booking reference", reference],
    ["Payment", input.paymentMode],
    ["Pickup", `${fmt(input.pickupDate)} at ${input.pickupLocation}`],
    ["Return", `${fmt(input.returnDate)} at ${input.returnLocation}`],
    ["Days", String(days)],
    ["Your estimated payout", payoutText],
  ];
  const dashboardUrl = surfaceUrl("main", "/dashboard/partner");

  const text = [
    `Hello ${input.partnerName || "there"},`,
    "",
    "One of your cars has been booked. Renter details are not shared with partners.",
    "",
    ...details.map(([label, value]) => `${label}: ${value}`),
    "",
    "The payout shown is an estimate based on the booked days. Track the booking in your partner dashboard:",
    dashboardUrl,
    "",
    "Cosmara",
  ].join("\n");

  const rows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#666;vertical-align:top">${escapeHtml(label)}</td>` +
        `<td style="padding:6px 0;font-weight:600;color:#222">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#222">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:16px;padding:32px">
<p style="margin:0 0 12px;color:#8b6b45;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Cosmara partners</p>
<h1 style="margin:0 0 12px;font-size:24px">${escapeHtml(subject)}</h1>
<p style="line-height:1.6;color:#555">Hello ${escapeHtml(input.partnerName || "there")}, one of your cars has been booked. Renter details are not shared with partners.</p>
<table style="border-collapse:collapse;margin:16px 0">${rows}</table>
<p style="line-height:1.6;color:#555">The payout is an estimate based on the booked days.</p>
<p style="margin:16px 0 0"><a href="${escapeHtml(dashboardUrl)}" style="color:#8b6b45">Open your partner dashboard</a></p>
</div></body></html>`;

  await sendEmail({
    idempotencyKey: `partner-booking:${input.bookingId}`,
    to: input.partnerEmail,
    subject,
    html,
    text,
  }).catch((error: unknown) => {
    console.error(`[partner] booking notice failed (${reference}):`, error);
  });
}
