import type { AirportPickup, Booking, WeddingEventRequest } from "@/types";
import type { CustomerTourRequest } from "@/lib/services/tours";
import { EXPIRED_BOOKING_REASON } from "@/lib/constants/booking-status";

export const SUPPORT_NUMBER = "254758500943";
export const SUPPORT_HREF = `tel:+${SUPPORT_NUMBER}`;

export type ServiceKey = "car" | "airport" | "wedding" | "tours" | "shop";
export const SERVICE_KEYS: ServiceKey[] = ["car", "airport", "wedding", "tours", "shop"];

/** What the customer can do on a record right now. Computed from the record, never guessed in the UI. */
export type RecordAction =
  | "pay"
  | "retry"
  | "waiting"
  | "support"
  | "agreement"
  | "request-again"
  | null;

export const formatKsh = (amount: number | null | undefined) =>
  amount == null ? "—" : `KSh ${Number(amount).toLocaleString("en-KE")}`;

export const formatDate = (value: string) =>
  new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });

export const shortRef = (id: string) => id.slice(0, 8).toUpperCase();

// ── Car hire ──────────────────────────────────────────────────────────────────

export const BOOKING_LABELS: Record<string, string> = {
  confirmed: "Confirmed",
  pending: "Awaiting payment",
  completed: "Completed",
  cancelled: "Cancelled",
  failed: "Payment failed",
};

export const BOOKING_DESCRIPTIONS: Record<string, string> = {
  pending: "We are waiting for M-Pesa payment confirmation. Your booking is not confirmed yet.",
  confirmed: "Your rental is confirmed. Use Manage to review or cancel the booking.",
  completed: "This rental is complete. Thank you for riding with us.",
  cancelled: "This booking was cancelled.",
  failed: "The payment did not complete. You can retry the payment below.",
};

export const BOOKING_STYLES: Record<string, string> = {
  confirmed: "bg-primary text-primary-foreground",
  pending: "bg-muted text-muted-foreground border border-border",
  completed: "bg-accent text-accent-foreground",
  cancelled: "bg-destructive/10 text-destructive border border-destructive/20",
  failed: "bg-destructive/20 text-destructive-foreground border border-destructive/30",
};

export function bookingAction(booking: Booking): RecordAction {
  if (booking.status === "pending") {
    if (booking.payment_failure_reason) return "support";
    if (booking.checkout_request_id) return "waiting";
    return "pay";
  }
  if (booking.status === "failed") {
    return booking.payment_failure_reason === EXPIRED_BOOKING_REASON ? "support" : "retry";
  }
  return null;
}

// ── Airport transfers ─────────────────────────────────────────────────────────

export const AIRPORT_LABELS: Record<string, string> = {
  pending_payment: "Awaiting payment",
  payment_failed: "Payment failed",
  requested: "Paid · awaiting confirmation",
  accepted: "Accepted",
  in_progress: "In progress",
  completed: "Completed",
  rejected: "Needs follow-up",
  cancelled: "Cancelled",
};

export const AIRPORT_DESCRIPTIONS: Record<string, string> = {
  pending_payment:
    "Payment confirmation is still pending. Check your M-Pesa messages or contact support before submitting again.",
  payment_failed:
    "Payment did not complete. If money was deducted, contact support before trying again.",
  requested: "Payment is confirmed. Our team will review and confirm the transfer.",
  accepted: "Our team accepted the request and is arranging your transfer.",
  in_progress: "Your airport transfer is underway.",
  completed: "This transfer has been completed.",
  rejected: "Our team could not accept this request. Contact support to discuss next steps.",
  cancelled: "This transfer was cancelled. Contact support if you need help.",
};

export const AIRPORT_STYLES: Record<string, string> = {
  pending_payment: "bg-muted text-muted-foreground border border-border",
  payment_failed: "bg-destructive/10 text-destructive border border-destructive/20",
  requested: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20",
  accepted: "bg-primary text-primary-foreground",
  in_progress: "bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-500/20",
  completed: "bg-accent text-accent-foreground",
  rejected: "bg-destructive/10 text-destructive border border-destructive/20",
  cancelled: "bg-muted text-muted-foreground border border-border",
};

export function airportAction(pickup: AirportPickup): RecordAction {
  switch (pickup.status) {
    case "pending_payment":
      if (pickup.payment_failure_reason) return "support";
      if (pickup.checkout_request_id) return "waiting";
      return "pay";
    case "payment_failed":
      return "retry";
    case "rejected":
      return "request-again";
    case "cancelled":
      return "support";
    default:
      return null;
  }
}

// ── Wedding transport ─────────────────────────────────────────────────────────

export const WEDDING_LABELS: Record<string, string> = {
  new: "Received",
  contacted: "Contacted",
  quoted: "Quote in progress",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  spam: "Closed",
};

export const WEDDING_DESCRIPTIONS: Record<string, string> = {
  new: "Your enquiry is with our team. We’ll contact you to discuss your plans.",
  contacted: "Our team has reached out and is following up on your event details.",
  quoted: "We’re preparing or have shared a tailored transport proposal with you.",
  confirmed: "Your wedding transport plans have been confirmed with our team.",
  cancelled: "This enquiry was cancelled. Contact our team if you have questions.",
  spam: "This enquiry was closed after three unsuccessful payment attempts. Contact our team if you need assistance.",
};

export const WEDDING_STYLES: Record<string, string> = {
  new: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20",
  contacted: "bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-500/20",
  quoted: "bg-violet-500/10 text-violet-800 dark:text-violet-300 border border-violet-500/20",
  confirmed: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20",
  cancelled: "bg-muted text-muted-foreground border border-border",
  spam: "bg-destructive/10 text-destructive border border-destructive/20",
};

export function weddingAction(request: WeddingEventRequest): RecordAction {
  if (request.status === "confirmed") return "agreement";
  if (request.status === "cancelled" || request.status === "spam") return "support";
  if (request.status !== "quoted") return null;
  if (request.payment_status === "paid" || Number(request.paid_amount ?? 0) > 0) return null;
  if ((request.payment_attempts ?? 0) >= 3) return "support";
  if (request.payment_status === "pending") return "waiting";
  if (request.payment_status === "failed") return "retry";
  return "pay";
}

// ── Tours ─────────────────────────────────────────────────────────────────────

export const TOUR_LABELS: Record<string, string> = {
  new: "Request received",
  contacted: "In discussion",
  awaiting_payment: "Payment requested",
  paid: "Paid",
  declined: "Not confirmed",
  cancelled: "Cancelled",
};

export const TOUR_STYLES: Record<string, string> = {
  new: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20",
  contacted: "bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-500/20",
  awaiting_payment: "bg-violet-500/10 text-violet-800 dark:text-violet-300 border border-violet-500/20",
  paid: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20",
  declined: "bg-muted text-muted-foreground border border-border",
  cancelled: "bg-muted text-muted-foreground border border-border",
};

export const TOUR_PAYMENT_LABELS: Record<string, string> = {
  not_started: "Not requested",
  pending: "Prompt sent",
  failed: "Payment failed",
  paid: "Paid",
};

export function tourAction(request: CustomerTourRequest): RecordAction {
  if (request.payment_status === "pending") return "waiting";
  if (request.status === "awaiting_payment" && request.payment_status !== "paid") return "support";
  return null;
}

/** True when the record needs the customer to act. Drives the attention dot on each service tab. */
export const needsAttention = (action: RecordAction) => action === "pay" || action === "retry";
