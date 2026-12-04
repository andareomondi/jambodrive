import type { SupabaseClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { sendBookingReceipt, sendPickupReceipt } from "@/lib/email/receipts";

export type PaymentKind =
  "booking" | "airport" | "wedding" | "tour" | "facilitator";
export const PAYMENT_KINDS: readonly PaymentKind[] = [
  "booking",
  "airport",
  "wedding",
  "tour",
  "facilitator",
];

export interface InitiateInput {
  kind: PaymentKind;
  id: string;
  email?: string;
  phone?: string;
  amount?: number;
  reference?: string;
  actorId: string | null;
}

export interface InitiateResult {
  success: boolean;
  authorizationUrl?: string;
  reference?: string;
  accessCode?: string;
  error?: string;
}

export interface PaymentStatusResult {
  status: string;
  pending: boolean;
  reason: string | null;
  receiptNumber: string | null;
  amount: number | null;
  settled?: boolean;
}

interface PaystackResponse<T> {
  status: boolean;
  message: string;
  data: T;
}

function secretKey() {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("Paystack secret key is not configured.");
  return secret;
}

export function verifyPaystackWebhook(
  rawBody: string,
  signature: string | null,
) {
  if (!signature) return false;
  const hash = createHmac("sha512", secretKey()).update(rawBody).digest("hex");
  return hash === signature;
}

async function paystackRequest<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const body = (await response
    .json()
    .catch(() => ({}))) as PaystackResponse<T> & { message?: string };
  if (!response.ok || body.status === false) {
    throw new Error(
      body.message || `Paystack request failed (${response.status}).`,
    );
  }
  return body;
}

export async function initializePaystackTransaction(input: InitiateInput) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error("A valid payment amount is required.");
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not configured.");
  if (!input.email)
    throw new Error("An email address is required for Paystack checkout.");

  const metadata = {
    payment_kind: input.kind,
    record_id: input.id,
    phone: input.phone ?? null,
  };
  const body = await paystackRequest<{
    authorization_url: string;
    access_code: string;
    reference: string;
  }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: Math.round(amount * 100),
      currency: "KES",
      reference: input.reference,
      callback_url: `${appUrl}/api/paystack/callback`,
      metadata,
      channels: ["card", "bank", "ussd", "qr", "mobile_money", "bank_transfer"],
    }),
  });
  return body.data;
}

export async function verifyPaystackTransaction(reference: string) {
  const body = await paystackRequest<{
    reference: string;
    status:
      | "abandoned"
      | "failed"
      | "ongoing"
      | "paused"
      | "pending"
      | "reversed"
      | "success";
    amount: number;
    currency: string;
    channel: string;
    paid_at: string | null;
    metadata: Record<string, unknown> | null;
  }>(`/transaction/verify/${encodeURIComponent(reference)}`);
  return body.data;
}

interface RecordConfig {
  table:
    "bookings" | "airport_pickups" | "wedding_event_requests" | "tour_requests";
  ownerColumn: "profile_id" | "customer_id" | null;
  statusColumn: string;
  paidValue: string;
  failedValue: string;
  amountColumn: string;
  select: string;
}

export const PAYSTACK_RECORD_CONFIG: Record<PaymentKind, RecordConfig> = {
  booking: {
    table: "bookings",
    ownerColumn: "profile_id",
    statusColumn: "status",
    paidValue: "confirmed",
    failedValue: "failed",
    amountColumn: "paid_amount",
    select:
      "id, profile_id, car_id, status, total_price, paid_amount, mpesa_receipt_number, checkout_request_id, payment_failure_reason",
  },

  airport: {
    table: "airport_pickups",
    ownerColumn: "customer_id",
    statusColumn: "payment_status",
    paidValue: "paid",
    failedValue: "failed",
    amountColumn: "paid_amount",
    select:
      "id, customer_id, status, payment_status, fare_amount, paid_amount, mpesa_receipt_number, checkout_request_id, payment_failure_reason",
  },
  wedding: {
    table: "wedding_event_requests",
    ownerColumn: "customer_id",
    statusColumn: "payment_status",
    paidValue: "paid",
    failedValue: "failed",
    amountColumn: "paid_amount",
    select:
      "id, customer_id, status, payment_status, quote_amount, paid_amount, mpesa_receipt_number, checkout_request_id, payment_failure_reason",
  },
  tour: {
    table: "tour_requests",
    ownerColumn: null,
    statusColumn: "payment_status",
    paidValue: "paid",
    failedValue: "failed",
    amountColumn: "paid_amount",
    select:
      "id, customer_id, status, payment_status, paid_amount, mpesa_receipt_number, checkout_request_id, payment_failure_reason, amount, final_amount",
  },
  facilitator: {
    table: "bookings",
    ownerColumn: "profile_id",
    statusColumn: "status",
    paidValue: "confirmed",
    failedValue: "failed",
    amountColumn: "paid_amount",
    select:
      "id, profile_id, status, paid_amount, mpesa_receipt_number, checkout_request_id, payment_failure_reason",
  },
};

/**
 * Everything that happens once a payment is recorded as paid: the car is taken
 * off the market and the receipt email goes out. Runs only for the request that
 * made the change, so the webhook, the callback and the status check cannot repeat
 * it. A failure here is logged and never reverts the payment.
 */
async function afterPaid(
  admin: SupabaseClient,
  kind: PaymentKind,
  id: string,
  record: Record<string, unknown>,
) {
  if (kind === "booking" && typeof record.car_id === "string") {
    const { error } = await admin
      .from("cars")
      .update({ available: false })
      .eq("id", record.car_id);
    if (error)
      console.error(
        `[Paystack] Payment saved for booking ${id}, but the car could not be marked unavailable:`,
        error,
      );
  }
  try {
    if (kind === "booking") await sendBookingReceipt(admin, id);
    if (kind === "airport") await sendPickupReceipt(admin, id);
  } catch (error) {
    console.error(
      `[Paystack] Payment saved for ${kind} ${id}, but the receipt email failed:`,
      error,
    );
  }
}

export async function settlePaystackPayment(
  admin: SupabaseClient,
  kind: PaymentKind,
  id: string,
): Promise<PaymentStatusResult> {
  const config = PAYSTACK_RECORD_CONFIG[kind];
  const { data: row, error } = await admin
    .from(config.table)
    .select(config.select)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!row)
    return {
      status: "failed",
      pending: false,
      reason: "Payment record not found.",
      receiptNumber: null,
      amount: null,
    };

  const record = row as unknown as Record<string, unknown>;
  const currentStatus = String(record[config.statusColumn] ?? "pending");
  if (currentStatus === config.paidValue) {
    return {
      status: currentStatus,
      pending: false,
      reason: null,
      receiptNumber:
        typeof record.mpesa_receipt_number === "string"
          ? record.mpesa_receipt_number
          : null,
      amount: Number(record[config.amountColumn] ?? 0) || null,
    };
  }
  if (currentStatus === config.failedValue) {
    return {
      status: currentStatus,
      pending: false,
      reason:
        typeof record.payment_failure_reason === "string"
          ? record.payment_failure_reason
          : "Payment failed.",
      receiptNumber: null,
      amount: null,
    };
  }

  const reference =
    typeof record.checkout_request_id === "string"
      ? record.checkout_request_id
      : null;
  if (!reference)
    return {
      status: currentStatus,
      pending: true,
      reason:
        typeof record.payment_failure_reason === "string"
          ? record.payment_failure_reason
          : null,
      receiptNumber: null,
      amount: null,
    };

  let outcome: PaymentStatusResult | null = null;
  try {
    const transaction = await verifyPaystackTransaction(reference);
    if (transaction.status === "success") {
      const amount = Math.round(transaction.amount / 100);
      const updates: Record<string, unknown> = {
        [config.statusColumn]: config.paidValue,
        [config.amountColumn]: amount,
        mpesa_receipt_number: transaction.reference,
        mpesa_phone: null,
        payment_failure_reason: null,
      };
      if (kind === "booking" || kind === "facilitator")
        updates.status = config.paidValue;
      if (kind === "wedding") updates.status = "confirmed";
      if (kind === "airport") updates.status = "requested";
      // Only the request that actually changes the row counts as the settlement.
      const { data: changed, error: updateError } = await admin
        .from(config.table)
        .update(updates)
        .eq("id", id)
        .neq(config.statusColumn, config.paidValue)
        .select("id");
      if (updateError) throw updateError;
      outcome = {
        status: config.paidValue,
        pending: false,
        reason: null,
        receiptNumber: transaction.reference,
        amount,
        settled: Boolean(changed?.length),
      };
    }
    if (
      transaction.status === "failed" ||
      transaction.status === "abandoned" ||
      transaction.status === "reversed"
    ) {
      const reason = `Paystack ${transaction.status} the payment.`;
      // Never overwrite a payment that another request has already recorded as paid.
      await admin
        .from(config.table)
        .update({
          [config.statusColumn]: config.failedValue,
          payment_failure_reason: reason,
        })
        .eq("id", id)
        .neq(config.statusColumn, config.paidValue);
      return {
        status: config.failedValue,
        pending: false,
        reason,
        receiptNumber: null,
        amount: null,
        settled: true,
      };
    }
  } catch (error) {
    console.error("[Paystack] Status verification failed:", error);
  }

  if (outcome) {
    if (outcome.settled) await afterPaid(admin, kind, id, record);
    return outcome;
  }

  return {
    status: currentStatus,
    pending: true,
    reason: "Waiting for Paystack confirmation.",
    receiptNumber: null,
    amount: null,
  };
}
