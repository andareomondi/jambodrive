import type { SupabaseClient } from "@supabase/supabase-js";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sendBookingReceipt, sendPickupReceipt } from "@/lib/email/receipts";
import { notifyPaymentFailed } from "@/lib/email/booking-events";
import { notifyTeam } from "@/lib/notifications/team-alerts";

const PAID_KIND_LABELS: Record<PaymentKind, string> = {
  booking: "Car hire",
  airport: "Airport pickup",
  wedding: "Wedding transport",
  tour: "Tour",
  facilitator: "Facilitator fee",
  shop: "Shop order",
};

/**
 * How Paystack payments reach the database.
 *
 * Every path (the browser's status checks, Paystack's redirect callback and its
 * webhook) ends in settleTransaction(). It works from the Paystack transaction
 * itself, not from whichever reference the record happens to store, so a payment
 * is recorded even if the customer paid on an earlier checkout. The update is
 * guarded on the current status, so two paths can never both settle one payment
 * or send two receipts.
 */

export const PAYMENT_KINDS = [
  "booking",
  "airport",
  "wedding",
  "tour",
  "facilitator",
  "shop",
] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export function isPaymentKind(value: unknown): value is PaymentKind {
  return (
    typeof value === "string" &&
    (PAYMENT_KINDS as readonly string[]).includes(value)
  );
}

export interface PaymentStatusResult {
  /** The record's own status value. */
  status: string;
  /** True while Paystack has not reached a final answer. */
  pending: boolean;
  /** True once the money is confirmed on the record. */
  paid: boolean;
  reason: string | null;
  receiptNumber: string | null;
  amount: number | null;
  /** True when this call changed the record, so one-time side effects ran here. */
  settled: boolean;
}

/** A Paystack transaction that does not point at a payment record we know. */
export class UnknownPaymentError extends Error {}

export type PaystackTransactionStatus =
  | "abandoned"
  | "failed"
  | "ongoing"
  | "paused"
  | "pending"
  | "processing"
  | "queued"
  | "reversed"
  | "success";

export interface PaystackTransaction {
  reference: string;
  status: PaystackTransactionStatus;
  /** In the currency's smallest unit (cents for KES). */
  amount: number;
  currency: string;
  channel: string;
  paid_at: string | null;
  metadata: Record<string, unknown> | null;
}

type Row = Record<string, unknown>;

interface Settlement {
  reference: string;
  /** Whole shillings actually received. */
  amount: number;
  paidAt: string | null;
}

interface RecordConfig {
  table:
    | "bookings"
    | "airport_pickups"
    | "wedding_event_requests"
    | "tour_requests"
    | "shop_orders";
  /** Whose record it is, for the authorisation check. Null means anyone may pay it. */
  ownerColumn: "profile_id" | "customer_id" | null;
  select: string;
  /** The column that carries this payment's outcome, and the values it moves through. */
  statusColumn: string;
  pendingValue: string;
  paidValue: string;
  failedValue: string;
  receiptColumn: string;
  amountColumn: string;
  reasonColumn: string;
  /** Whole shillings due on the record. */
  due: (row: Row) => number;
  /** Written when a checkout opens. */
  opened: (reference: string) => Row;
  /** Written when the money is confirmed. */
  paid: (settlement: Settlement) => Row;
  /** Written when a checkout fails or is abandoned. */
  failed: (reason: string) => Row;
}

const OPENED_REASON = "Paystack checkout opened. Waiting for confirmation.";
const toNumber = (value: unknown) => Number(value ?? 0);
const toText = (value: unknown) =>
  typeof value === "string" && value ? value : null;

export const PAYSTACK_RECORD_CONFIG: Record<PaymentKind, RecordConfig> = {
  booking: {
    table: "bookings",
    ownerColumn: "profile_id",
    select:
      "id, profile_id, car_id, status, total_price, paid_amount, checkout_request_id, mpesa_receipt_number, payment_failure_reason",
    statusColumn: "status",
    pendingValue: "pending",
    paidValue: "confirmed",
    failedValue: "failed",
    receiptColumn: "mpesa_receipt_number",
    amountColumn: "paid_amount",
    reasonColumn: "payment_failure_reason",
    due: (row) => toNumber(row.total_price),
    opened: (reference) => ({
      status: "pending",
      checkout_request_id: reference,
      payment_failure_reason: OPENED_REASON,
    }),
    paid: (s) => ({
      status: "confirmed",
      paid_amount: s.amount,
      mpesa_receipt_number: s.reference,
      mpesa_transaction_date: s.paidAt,
      payment_failure_reason: null,
    }),
    failed: (reason) => ({ status: "failed", payment_failure_reason: reason }),
  },
  airport: {
    table: "airport_pickups",
    ownerColumn: "customer_id",
    select:
      "id, customer_id, status, payment_status, fare_amount, paid_amount, checkout_request_id, mpesa_receipt_number, payment_failure_reason",
    statusColumn: "payment_status",
    pendingValue: "pending",
    paidValue: "paid",
    failedValue: "failed",
    receiptColumn: "mpesa_receipt_number",
    amountColumn: "paid_amount",
    reasonColumn: "payment_failure_reason",
    due: (row) => toNumber(row.fare_amount),
    opened: (reference) => ({
      status: "pending_payment",
      payment_status: "pending",
      checkout_request_id: reference,
      payment_failure_reason: OPENED_REASON,
    }),
    paid: (s) => ({
      status: "requested",
      payment_status: "paid",
      paid_amount: s.amount,
      mpesa_receipt_number: s.reference,
      mpesa_transaction_date: s.paidAt,
      payment_failure_reason: null,
    }),
    failed: (reason) => ({
      payment_status: "failed",
      payment_failure_reason: reason,
    }),
  },
  wedding: {
    table: "wedding_event_requests",
    ownerColumn: "customer_id",
    select:
      "id, customer_id, status, payment_status, quote_amount, paid_amount, checkout_request_id, mpesa_receipt_number, payment_failure_reason",
    statusColumn: "payment_status",
    pendingValue: "pending",
    paidValue: "paid",
    failedValue: "failed",
    receiptColumn: "mpesa_receipt_number",
    amountColumn: "paid_amount",
    reasonColumn: "payment_failure_reason",
    due: (row) => toNumber(row.quote_amount),
    opened: (reference) => ({
      payment_status: "pending",
      checkout_request_id: reference,
      payment_failure_reason: OPENED_REASON,
    }),
    paid: (s) => ({
      status: "confirmed",
      payment_status: "paid",
      paid_amount: s.amount,
      mpesa_receipt_number: s.reference,
      mpesa_transaction_date: s.paidAt,
      payment_failure_reason: null,
    }),
    failed: (reason) => ({
      payment_status: "failed",
      payment_failure_reason: reason,
    }),
  },
  tour: {
    table: "tour_requests",
    ownerColumn: null,
    select:
      "id, customer_id, status, payment_status, amount, final_amount, paid_amount, checkout_request_id, mpesa_receipt_number, payment_failure_reason",
    statusColumn: "payment_status",
    pendingValue: "pending",
    paidValue: "paid",
    failedValue: "failed",
    receiptColumn: "mpesa_receipt_number",
    amountColumn: "paid_amount",
    reasonColumn: "payment_failure_reason",
    due: (row) => toNumber(row.final_amount ?? row.amount),
    opened: (reference) => ({
      payment_status: "pending",
      checkout_request_id: reference,
      payment_failure_reason: OPENED_REASON,
    }),
    paid: (s) => ({
      status: "paid",
      payment_status: "paid",
      paid_amount: s.amount,
      mpesa_receipt_number: s.reference,
      mpesa_transaction_date: s.paidAt,
      payment_failure_reason: null,
    }),
    failed: (reason) => ({
      payment_status: "failed",
      payment_failure_reason: reason,
    }),
  },
  /**
   * A late-return or damage fee taken at vehicle return. The rental keeps its own
   * status until the fee is confirmed; then the return completes in the same write.
   */
  facilitator: {
    table: "bookings",
    ownerColumn: "profile_id",
    select:
      "id, profile_id, car_id, status, additional_fee_status, additional_fee_amount, additional_fee_receipt, additional_fee_reason, checkout_request_id",
    statusColumn: "additional_fee_status",
    pendingValue: "pending",
    paidValue: "confirmed",
    failedValue: "failed",
    receiptColumn: "additional_fee_receipt",
    amountColumn: "additional_fee_amount",
    reasonColumn: "additional_fee_reason",
    // The fee is always passed in explicitly, so there is no default due amount.
    due: () => 0,
    opened: (reference) => ({
      additional_fee_status: "pending",
      additional_fee_reason: OPENED_REASON,
      checkout_request_id: reference,
    }),
    paid: (s) => ({
      status: "completed",
      additional_fee_status: "confirmed",
      additional_fee_amount: s.amount,
      additional_fee_receipt: s.reference,
      additional_fee_reason: null,
    }),
    failed: (reason) => ({
      additional_fee_status: "failed",
      additional_fee_reason: reason,
    }),
  },
  shop: {
    table: "shop_orders",
    ownerColumn: "customer_id",
    select:
      "id, customer_id, status, payment_status, total_amount, paid_amount, checkout_request_id, mpesa_receipt_number, payment_failure_reason",
    statusColumn: "payment_status",
    pendingValue: "pending",
    paidValue: "paid",
    failedValue: "failed",
    receiptColumn: "mpesa_receipt_number",
    amountColumn: "paid_amount",
    reasonColumn: "payment_failure_reason",
    due: (row) => toNumber(row.total_amount),
    opened: (reference) => ({
      payment_status: "pending",
      checkout_request_id: reference,
      payment_failure_reason: OPENED_REASON,
    }),
    paid: (s) => ({
      payment_status: "paid",
      paid_amount: s.amount,
      mpesa_receipt_number: s.reference,
      mpesa_transaction_date: s.paidAt,
      payment_failure_reason: null,
    }),
    failed: (reason) => ({
      payment_status: "failed",
      payment_failure_reason: reason,
    }),
  },
};

function secretKey() {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("Paystack secret key is not configured.");
  return secret;
}

/** Checks Paystack's x-paystack-signature header against the raw request body. */
export function verifyPaystackWebhook(
  rawBody: string,
  signature: string | null,
): boolean {
  if (!signature) return false;
  const expected = Buffer.from(
    createHmac("sha512", secretKey()).update(rawBody).digest("hex"),
  );
  const received = Buffer.from(signature);
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

async function paystackRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: T;
  };
  if (!response.ok || body.status === false || body.data === undefined) {
    throw new Error(
      body.message || `Paystack request failed (${response.status}).`,
    );
  }
  return body.data;
}

/** A reference unique to each checkout, so a retry can never reuse an earlier one. */
export function newPaymentReference(kind: PaymentKind, id: string): string {
  return `cosmara-${kind}-${id.slice(0, 8)}-${randomBytes(6).toString("hex")}`;
}

export async function initializePaystackTransaction(input: {
  kind: PaymentKind;
  id: string;
  email: string;
  /** Whole shillings. */
  amountKes: number;
  phone: string | null;
  reference: string;
}): Promise<{
  authorization_url: string;
  access_code: string;
  reference: string;
}> {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not configured.");

  return paystackRequest("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: Math.round(input.amountKes * 100),
      currency: "KES",
      reference: input.reference,
      callback_url: `${appUrl}/api/paystack/callback`,
      metadata: {
        payment_kind: input.kind,
        record_id: input.id,
        // What the customer was asked to pay. Settlement compares what arrived to this.
        expected_kes: input.amountKes,
        phone: input.phone,
      },
      channels: ["card", "bank", "ussd", "qr", "mobile_money", "bank_transfer"],
    }),
  });
}

export async function verifyPaystackTransaction(
  reference: string,
): Promise<PaystackTransaction> {
  return paystackRequest<PaystackTransaction>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
}

function paidResult(record: Row, config: RecordConfig): PaymentStatusResult {
  return {
    status: config.paidValue,
    pending: false,
    paid: true,
    reason: null,
    receiptNumber: toText(record[config.receiptColumn]),
    amount: toNumber(record[config.amountColumn]) || null,
    settled: false,
  };
}

async function markFailed(
  admin: SupabaseClient,
  kind: PaymentKind,
  id: string,
  reason: string,
): Promise<PaymentStatusResult> {
  const config = PAYSTACK_RECORD_CONFIG[kind];
  const { data: changed, error } = await admin
    .from(config.table)
    .update(config.failed(reason))
    .eq("id", id)
    .neq(config.statusColumn, config.paidValue)
    .select("id");
  if (error) throw error;

  if (changed?.length) {
    await notifyPaymentFailed(admin, kind, id, reason, config.table);
  }

  if (!changed?.length) {
    // Another request recorded the payment in the meantime. Report that instead.
    const { data: latest } = await admin
      .from(config.table)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (latest) return paidResult(latest as unknown as Row, config);
  }
  return {
    status: config.failedValue,
    pending: false,
    paid: false,
    reason,
    receiptNumber: null,
    amount: null,
    settled: Boolean(changed?.length),
  };
}

/**
 * Side effects of a payment that was just recorded. Failures are logged; the payment stands.
 * A car's `available` flag means "in service". Rentals are tracked by booking dates, so paying
 * for a booking does not change the flag.
 */
async function afterPaid(admin: SupabaseClient, kind: PaymentKind, id: string) {
  try {
    if (kind === "booking") await sendBookingReceipt(admin, id);
    if (kind === "airport") await sendPickupReceipt(admin, id);
  } catch (error) {
    console.error(
      `[Paystack] ${kind} ${id} is paid, but the receipt email failed:`,
      error,
    );
  }
}

/**
 * Records what a verified Paystack transaction says about its payment record.
 * Callers pass a transaction they have just verified with Paystack.
 */
export async function settleTransaction(
  admin: SupabaseClient,
  transaction: PaystackTransaction,
): Promise<PaymentStatusResult> {
  const kind = transaction.metadata?.payment_kind;
  const id = transaction.metadata?.record_id;
  if (!isPaymentKind(kind) || typeof id !== "string" || !id) {
    throw new UnknownPaymentError(
      `Transaction ${transaction.reference} is not a Cosmara payment.`,
    );
  }

  const config = PAYSTACK_RECORD_CONFIG[kind];
  const { data, error } = await admin
    .from(config.table)
    .select(config.select)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data)
    throw new UnknownPaymentError(
      `No ${kind} record ${id} for transaction ${transaction.reference}.`,
    );

  const record = data as unknown as Row;
  const status = String(record[config.statusColumn] ?? "");

  if (transaction.status === "success") {
    if (status === config.paidValue) {
      const recorded = toText(record[config.receiptColumn]);
      if (recorded && recorded !== transaction.reference) {
        console.error(
          `[Paystack] ${kind} ${id} was paid again (${transaction.reference}); ${recorded} is already recorded. Refund may be due.`,
        );
      }
      return paidResult(record, config);
    }

    const received = Math.round(transaction.amount / 100);
    const due = Number(
      transaction.metadata?.expected_kes ?? config.due(record),
    );
    if (received < due) {
      console.error(
        `[Paystack] ${kind} ${id} received Ksh ${received} of Ksh ${due} (${transaction.reference}).`,
      );
      return markFailed(
        admin,
        kind,
        id,
        `Paid Ksh ${received} of Ksh ${due} due. Our team will contact you about the balance.`,
      );
    }

    const { data: changed, error: updateError } = await admin
      .from(config.table)
      .update(
        config.paid({
          reference: transaction.reference,
          amount: received,
          paidAt: transaction.paid_at,
        }),
      )
      .eq("id", id)
      .neq(config.statusColumn, config.paidValue)
      .select("id");
    if (updateError) {
      if (
        kind === "booking" &&
        updateError.message.includes("CAR_ALREADY_BOOKED")
      ) {
        // The money is in, but another live booking now covers these dates. Record the problem
        // so it cannot be missed, and alert the team to refund or rebook.
        const reason = `Paid Ksh ${received} but the car was booked by someone else for these dates. Refund or rebook.`;
        await admin
          .from(config.table)
          .update(config.failed(reason))
          .eq("id", id);
        await notifyTeam({
          key: `paid-conflict-${id}-${transaction.reference}`,
          subject: "Action needed: paid booking clashes with another booking",
          lines: [
            ["Reference", id.slice(0, 8).toUpperCase()],
            ["Amount paid", `KSh ${received.toLocaleString("en-KE")}`],
            ["Paystack reference", transaction.reference],
            [
              "What to do",
              "Refund the customer or move them to another car, then contact them.",
            ],
          ],
        });
        return {
          status: config.failedValue,
          pending: false,
          paid: false,
          reason,
          receiptNumber: null,
          amount: null,
          settled: true,
        };
      }
      throw updateError;
    }

    if (!changed?.length) return paidResult(record, config);

    await afterPaid(admin, kind, id);
    await notifyTeam({
      key: `paid-${kind}-${id}-${transaction.reference}`,
      subject: `Payment received: ${PAID_KIND_LABELS[kind]}`,
      lines: [
        ["Service", PAID_KIND_LABELS[kind]],
        ["Reference", id.slice(0, 8).toUpperCase()],
        ["Amount paid", `KSh ${received.toLocaleString("en-KE")}`],
        ["Paystack reference", transaction.reference],
        ["Paid at", transaction.paid_at ?? "Not given"],
      ],
    });
    return {
      status: config.paidValue,
      pending: false,
      paid: true,
      reason: null,
      receiptNumber: transaction.reference,
      amount: received,
      settled: true,
    };
  }

  if (
    transaction.status === "failed" ||
    transaction.status === "abandoned" ||
    transaction.status === "reversed"
  ) {
    if (status === config.paidValue) return paidResult(record, config);

    // Only the checkout that is open for this record may fail it. An older checkout can
    // report back late without harm, and must not undo a newer one that is still in progress.
    if (record.checkout_request_id !== transaction.reference) {
      return {
        status,
        pending: status === config.pendingValue,
        paid: false,
        reason: null,
        receiptNumber: null,
        amount: null,
        settled: false,
      };
    }
    return markFailed(
      admin,
      kind,
      id,
      `Paystack ${transaction.status} the payment.`,
    );
  }

  // Ongoing, processing or queued: Paystack has no final answer yet.
  return {
    status,
    pending: true,
    paid: false,
    reason: null,
    receiptNumber: null,
    amount: null,
    settled: false,
  };
}

/** Verifies one Paystack reference with Paystack and records the result. */
export async function settleReference(
  admin: SupabaseClient,
  reference: string,
): Promise<PaymentStatusResult> {
  return settleTransaction(admin, await verifyPaystackTransaction(reference));
}

/**
 * Reports the record's current payment state. While the record is pending, the
 * checkout it holds is verified with Paystack, so a payment that completed
 * without the browser hearing about it is still recorded.
 */
export async function settleLatest(
  admin: SupabaseClient,
  kind: PaymentKind,
  id: string,
): Promise<PaymentStatusResult | null> {
  const config = PAYSTACK_RECORD_CONFIG[kind];
  const { data, error } = await admin
    .from(config.table)
    .select(config.select)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const record = data as unknown as Row;
  const status = String(record[config.statusColumn] ?? "");
  if (status !== config.pendingValue) {
    return {
      status,
      pending: false,
      paid: status === config.paidValue,
      reason: toText(record[config.reasonColumn]),
      receiptNumber: toText(record[config.receiptColumn]),
      amount: toNumber(record[config.amountColumn]) || null,
      settled: false,
    };
  }

  const reference = toText(record.checkout_request_id);
  if (!reference) {
    return {
      status,
      pending: true,
      paid: false,
      reason: null,
      receiptNumber: null,
      amount: null,
      settled: false,
    };
  }
  return settleReference(admin, reference);
}
