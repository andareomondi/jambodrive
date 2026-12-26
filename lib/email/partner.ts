import { notifyEvent } from "@/lib/email/parties";

interface SubmittedCar {
  manufacturer: string;
  model: string;
  year: number;
  payoutPerDay: number;
}

/** Sent when a partner submits. The applicant and the team both get it, in the standard layout. */
export async function sendPartnerSubmittedEmails(input: {
  applicationId: string;
  firstName: string;
  email: string;
  cars: SubmittedCar[];
}): Promise<void> {
  await notifyEvent({
    key: `partner-submitted:${input.applicationId}`,
    event: "Partner application submitted",
    subject: "We received your car partner request",
    message: "Thank you for offering your car(s) to Cosmara. Our team will review your request. Nothing is listed for hire until it is approved.",
    facts: input.cars.map((car, index) => [
      `Car ${index + 1}`,
      `${car.year} ${car.manufacturer} ${car.model}, KSh ${car.payoutPerDay.toLocaleString("en-KE")} per day`,
    ]),
    partner: { email: input.email, name: input.firstName },
  });
}

/** Sent when an admin approves or rejects. The applicant and the team both get it. */
export async function sendPartnerDecisionEmail(input: {
  applicationId: string;
  firstName: string;
  email: string;
  decision: "approved" | "rejected";
  notes: string | null;
}): Promise<void> {
  const approved = input.decision === "approved";
  await notifyEvent({
    key: `partner-decision:${input.applicationId}:${input.decision}`,
    event: `Partner application ${input.decision}`,
    subject: approved ? "Your cars are approved for hire" : "Update on your car partner request",
    message: approved
      ? "Good news: your car(s) have been approved and are now listed for hire. You can follow their bookings in your partner dashboard."
      : "Thank you for applying. After review we are not able to list your car(s) at this time.",
    facts: [["Decision", input.decision], ...(input.notes?.trim() ? [["Note", input.notes.trim()] as [string, string]] : [])],
    partner: { email: input.email, name: input.firstName },
  });
}
