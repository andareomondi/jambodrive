/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The payment engine. It is the only server code that talks to Daraja or
 * changes a payment record. Routes and server actions call these functions and
 * pass the reply on; nothing else builds an STK request.
 *
 *   initiatePayment           authorise, reserve the record, send the M-Pesa prompt
 *   checkPayment              ask Daraja for the final result and record it
 *   applyCallback             record the result Daraja posts to our callback URL
 *   resendPrompt              send a fresh prompt once the previous one has ended
 *   reconcilePendingPayments  settle payments whose customer closed the page
 *
 * Every Daraja call waits DARAJA_TIMEOUT_MS. A payment is only ever marked as
 * failed on a definite answer from Daraja, never because a request timed out.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { EXPIRED_BOOKING_REASON } from "@/lib/constants/booking-status";
import { sendBookingReceipt, sendPickupReceipt } from "@/lib/email/receipts";

// ─── Public types ───────────────────────────────────────────────────────────

export type PaymentKind = "booking" | "airport" | "wedding" | "tour" | "facilitator";

export const PAYMENT_KINDS: readonly PaymentKind[] = ["booking", "airport", "wedding", "tour", "facilitator"];
const RESENDABLE_KINDS: readonly PaymentKind[] = ["booking", "airport", "wedding"];

/**
 * Every Daraja call waits this long. Shorter waits can give up on a prompt M-Pesa
 * has already accepted, so the customer then sees a failure for a real payment.
 */
export const DARAJA_TIMEOUT_MS = 120_000;

const MAX_RESENDS = 3;
const RESEND_COOLDOWN_MS = 60_000;
const RECONCILE_BATCH = 20;

export interface Reply<T> {
  httpStatus: number;
  body: T;
}

export interface InitiateBody {
  success?: boolean;
  checkoutRequestId?: string;
  merchantRequestId?: string;
  error?: string;
  paymentMayBePending?: boolean;
}

export interface StatusBody {
  status: string;
  pending: boolean;
  reason: string | null;
  receiptNumber: string | null;
  amount: number | null;
  /** True only when this call changed the record, so receipts and side effects ran here. */
  settled?: boolean;
  error?: string;
}

export interface ResendBody {
  state: "sent" | "paid" | "open" | "failed";
  status?: string;
  error?: string;
}

export interface InitiateInput {
  kind: PaymentKind;
  id: string;
  phone: string;
  /** Required for facilitator fees, which set their own amount. */
  amount?: number;
  /** Account reference on the prompt. Used by facilitator fees. */
  reference?: string;
  /** The signed-in user, or null when nobody is signed in. */
  actorId: string | null;
}

export interface CallbackHint {
  kind: PaymentKind;
  id: string;
  attempt?: number;
}

/** The shape Daraja posts to our callback URL. */
export interface StkCallback {
  MerchantRequestID?: string;
  CheckoutRequestID: string;
  ResultCode: number;
  ResultDesc?: string;
  CallbackMetadata?: { Item: { Name: string; Value: string | number }[] };
}

// ─── Messages shown to customers ────────────────────────────────────────────

const RESERVED_MESSAGE = "M-Pesa payment request is being initiated.";
const PREVIOUS_MAY_BE_PROCESSING =
  "A previous payment request may still be processing. Check your M-Pesa messages or contact support before trying again.";
const SENT_UNCERTAIN =
  "M-Pesa did not return a confirmation that the request was rejected. The prompt may still arrive; do not retry if it does. Contact support if no prompt arrives.";
const NO_REFERENCE =
  "M-Pesa accepted the prompt but did not return a tracking reference. Do not retry if you approved it; check your M-Pesa messages or contact support.";
const TRACKING_NOT_SAVED =
  "M-Pesa accepted the prompt, but the payment tracking details could not be saved. Do not retry if you approved it; check your M-Pesa messages or contact support.";
const UNVERIFIED =
  "M-Pesa reported payment, but the amount could not be verified. Contact support before trying again.";

// ─── Daraja client ──────────────────────────────────────────────────────────

class DarajaUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DarajaUnavailableError";
  }
}

/** A request we refuse before anything is sent or reserved. */
class Refused extends Error {
  readonly httpStatus: number;
  constructor(httpStatus: number, message: string) {
    super(message);
    this.httpStatus = httpStatus;
  }
}

function darajaBaseUrl(): string {
  return process.env.MPESA_ENVIRONMENT === "live"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

/** Daraja expects the timestamp in East Africa Time, whatever timezone the server runs in. */
function darajaTimestamp(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}${part("second")}`;
}

function darajaPassword(timestamp: string): string {
  const shortcode = process.env.MPESA_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY;
  if (!shortcode || !passkey) throw new Error("M-Pesa payment configuration is incomplete.");
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
}

/** Accepts 07…, 7…, 2547… or +2547…, and returns 254XXXXXXXXX, or null when it is not a Kenyan mobile number. */
export function formatKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("254") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[17]\d{8}$/.test(local) ? `254${local}` : null;
}

interface DarajaResponse {
  status: number;
  ok: boolean;
  body: Record<string, unknown>;
}

/**
 * One place for every Daraja HTTP call. A timeout or a non-JSON body becomes a
 * DarajaUnavailableError, which callers treat as "unknown", never as "failed".
 */
async function darajaRequest(
  path: string,
  options: { method?: "GET" | "POST"; headers?: Record<string, string>; body?: unknown } = {},
): Promise<DarajaResponse> {
  try {
    const response = await fetch(`${darajaBaseUrl()}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(DARAJA_TIMEOUT_MS),
    });
    const text = await response.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new DarajaUnavailableError(`M-Pesa returned an unexpected response (HTTP ${response.status}).`);
    }
    return { status: response.status, ok: response.ok, body: parsed as Record<string, unknown> };
  } catch (error) {
    if (error instanceof DarajaUnavailableError) throw error;
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new DarajaUnavailableError(
      timedOut ? "M-Pesa did not answer within two minutes." : "Could not reach M-Pesa.",
    );
  }
}

let cachedToken: { value: string; expiresAt: number } | null = null;

/** Daraja tokens last an hour. Reusing one saves a round trip on every payment. */
async function accessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.value;
  const key = process.env.MPESA_CONSUMER_KEY;
  const secret = process.env.MPESA_CONSUMER_SECRET;
  if (!key || !secret) throw new Error("M-Pesa credentials are not configured.");
  const credentials = Buffer.from(`${key}:${secret}`).toString("base64");
  const response = await darajaRequest("/oauth/v1/generate?grant_type=client_credentials", {
    headers: { Authorization: `Basic ${credentials}` },
  });
  if (!response.ok || typeof response.body.access_token !== "string") {
    throw new DarajaUnavailableError(`M-Pesa token request failed (HTTP ${response.status}).`);
  }
  const lifetimeSeconds = Number(response.body.expires_in ?? 3599);
  cachedToken = {
    value: response.body.access_token,
    expiresAt: Date.now() + Math.max(lifetimeSeconds - 300, 60) * 1000,
  };
  return cachedToken.value;
}

function getFailureReason(resultCode: number, description: string | null): string {
  const known: Record<number, string> = {
    1: "There is not enough M-Pesa balance to complete this payment. If you have Fuliza, accept its prompt, or top up and try again.",
    17: "M-Pesa could not complete the request. Please try again later.",
    1032: "The M-Pesa payment was cancelled on the phone.",
    1037: "The M-Pesa prompt timed out before it was approved.",
    2001: "The M-Pesa PIN was not accepted. Check your PIN and try again.",
  };
  return (
    known[resultCode] ??
    (description ? `M-Pesa could not complete the payment: ${description}` : `M-Pesa could not complete the payment (error ${resultCode}).`)
  );
}

function asText(value: unknown): string | null {
  return value === null || value === undefined || value === "" ? null : String(value);
}

type StkPushResult =
  | { rejected: true; message: string }
  | { rejected: false; checkoutRequestId: string | null; merchantRequestId: string | null };

/** Sends the prompt. Throws DarajaUnavailableError when the outcome is unknown. */
async function sendStkPrompt(params: {
  phone: string;
  amount: number;
  reference: string;
  description: string;
  callbackUrl: string;
}): Promise<StkPushResult> {
  const shortcode = process.env.MPESA_SHORTCODE!;
  const timestamp = darajaTimestamp();
  const token = await accessToken();
  const response = await darajaRequest("/mpesa/stkpush/v1/processrequest", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: {
      BusinessShortCode: shortcode,
      Password: darajaPassword(timestamp),
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: params.amount,
      PartyA: params.phone,
      PartyB: shortcode,
      PhoneNumber: params.phone,
      CallBackURL: params.callbackUrl,
      AccountReference: params.reference,
      TransactionDesc: params.description,
    },
  });
  if (!response.ok || String(response.body.ResponseCode ?? "") !== "0") {
    return {
      rejected: true,
      message: typeof response.body.errorMessage === "string" ? response.body.errorMessage : "M-Pesa request was rejected.",
    };
  }
  return {
    rejected: false,
    checkoutRequestId: asText(response.body.CheckoutRequestID),
    merchantRequestId: asText(response.body.MerchantRequestID),
  };
}

type QueryResult =
  | { state: "pending" }
  | { state: "paid"; receiptNumber: string | null; transactionDate: string | null }
  | { state: "failed"; resultCode: number; resultDesc: string | null };

/** Asks Daraja for the final result of a prompt. "Still processing" comes back as pending, never as a failure. */
async function queryStkPrompt(checkoutRequestId: string): Promise<QueryResult> {
  const shortcode = process.env.MPESA_SHORTCODE!;
  const timestamp = darajaTimestamp();
  const token = await accessToken();
  const response = await darajaRequest("/mpesa/stkpushquery/v1/query", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: {
      BusinessShortCode: shortcode,
      Password: darajaPassword(timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    },
  });
  if (String(response.body.ResponseCode ?? "") !== "0") {
    if (String(response.body.errorCode ?? "") === "500.001.1001" || response.status >= 500) {
      return { state: "pending" };
    }
    throw new DarajaUnavailableError(
      typeof response.body.errorMessage === "string"
        ? response.body.errorMessage
        : "M-Pesa has not returned a final payment status yet.",
    );
  }
  const resultCode = Number(response.body.ResultCode);
  if (!Number.isFinite(resultCode)) return { state: "pending" };
  if (resultCode !== 0) {
    return { state: "failed", resultCode, resultDesc: asText(response.body.ResultDesc) };
  }
  return {
    state: "paid",
    receiptNumber: asText(response.body.MpesaReceiptNumber),
    transactionDate: asText(response.body.TransactionDate),
  };
}

// ─── Database helpers ───────────────────────────────────────────────────────

type Row = Record<string, any>;

let serviceClient: SupabaseClient | null = null;

/** Service-role client for server code only. It bypasses row-level security, so callers check access first. */
function adminClient(): SupabaseClient {
  if (!serviceClient) {
    serviceClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return serviceClient;
}

function applyFilters(query: any, filters: Row): any {
  let next = query;
  for (const [column, value] of Object.entries(filters)) {
    next = value === null ? next.is(column, null) : next.eq(column, value);
  }
  return next;
}

async function loadRow(db: SupabaseClient, spec: KindSpec, id: string): Promise<Row | null> {
  const { data, error } = await db.from(spec.table).select(spec.select).eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as Row | null) ?? null;
}

async function roleOf(db: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await db.from("profiles").select("role").eq("id", userId).maybeSingle();
  return (data?.role as string | undefined) ?? null;
}

/** True when the actor owns the record, or holds one of the listed roles. */
async function mayAct(db: SupabaseClient, spec: KindSpec, row: Row, actorId: string, roles: string[]): Promise<boolean> {
  if (spec.ownerColumn && row[spec.ownerColumn] === actorId) return true;
  if (roles.length === 0) return false;
  const role = await roleOf(db, actorId);
  return role !== null && roles.includes(role);
}

/** Updates a record only while it still matches the filters. Returns how many rows changed. */
async function updateWhere(
  db: SupabaseClient,
  table: string,
  id: string,
  filters: Row,
  changes: Row,
): Promise<{ changed: number; error: unknown }> {
  const { data, error } = await applyFilters(db.from(table).update(changes).eq("id", id), filters).select("id");
  return { changed: data?.length ?? 0, error };
}

/** Writes only while the record still waits for the prompt result (the pending guard). */
async function writeIfPending(db: SupabaseClient, spec: KindSpec, id: string, attempt: number, changes: Row) {
  return updateWhere(db, spec.table, id, spec.pendingGuard(attempt), changes);
}

async function markUncertain(db: SupabaseClient, spec: KindSpec, id: string, attempt: number, message: string) {
  const { error } = await writeIfPending(db, spec, id, attempt, { [spec.reasonColumn]: message });
  if (error) console.error(`[payments] Could not record an unclear ${spec.kind} result:`, error);
}

/** Atomically claims a record for a new prompt. Returns false when another request already has it. */
async function claimRecord(db: SupabaseClient, table: string, id: string, filters: Row, changes: Row): Promise<boolean> {
  const { data, error } = await applyFilters(db.from(table).update(changes).eq("id", id), filters).select("id").maybeSingle();
  if (error) throw error;
  return data !== null;
}

/**
 * Reserves the next prompt attempt for a wedding quote or tour. It is a
 * compare-and-swap: the update only applies if the attempt count, payment status
 * and workflow status are the ones we read. Two requests cannot both reserve the
 * same attempt, and a paid or pending record can never be reserved.
 */
async function reserveAttempt(db: SupabaseClient, table: string, row: Row, extra: Row): Promise<number> {
  const attemptsSoFar = Number(row.payment_attempts ?? 0);
  if (attemptsSoFar >= 3) throw new Refused(409, "The three M-Pesa payment attempts have been used.");
  const nextAttempt = attemptsSoFar + 1;
  const { data, error } = await applyFilters(
    db
      .from(table)
      .update({
        payment_status: "pending",
        payment_attempts: nextAttempt,
        checkout_request_id: null,
        payment_failure_reason: null,
        ...extra,
      })
      .eq("id", row.id),
    { status: row.status, payment_status: row.payment_status, payment_attempts: row.payment_attempts },
  )
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new Refused(409, "This request changed while the payment was being prepared. Refresh and check its current status.");
  }
  return nextAttempt;
}

// ─── Per-kind rules ─────────────────────────────────────────────────────────

/** What Daraja told us about one prompt, from either the callback or a status query. */
interface ResultFacts {
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string | null;
  receiptNumber: string | null;
  transactionDate: string | null;
  phone: string | null;
  /** Amount M-Pesa says it received. Null when not reported. */
  amountReceived: number | null;
  /** The reserved attempt number, when the callback URL carried one. */
  attempt?: number;
}

interface KindSpec {
  kind: PaymentKind;
  table: string;
  /** Columns loaded for every operation on this record. */
  select: string;
  /** The customer who owns the record, or null for staff-only records. */
  ownerColumn: string | null;
  /** Roles that may view and check the payment. */
  viewRoles: string[];
  /** Roles that may send a new prompt. The owner may always view. */
  startRoles: string[];
  /** Column that holds the payment state, and what the callback writes into it. */
  statusColumn: string;
  paidStatus: string;
  failedStatus: string;
  checkoutColumn: string;
  reasonColumn: string;
  description: string;
  /** Facilitator fees carry their own amount. Other records use the amount on the row. */
  amountFromCaller: boolean;
  /** Set on a resend, before the new prompt is sent. */
  resetOnResend: Row;
  /** Booking and airport records count resends. Wedding quotes count attempts instead. */
  resendCounter: boolean;
  /** Whether the callback URL carries an attempt number for this kind. */
  usesAttempts: boolean;
  reference: (row: Row, input: InitiateInput) => string;
  amountFromRow: (row: Row) => number;
  startBlocker: (row: Row) => string | null;
  reserve: (db: SupabaseClient, row: Row, phone: string, amount: number) => Promise<number>;
  /** Whether a Daraja result may still settle this record. */
  awaitingResult: (row: Row, attempt?: number) => boolean;
  /** Columns the result write must still match, so two results cannot both apply. */
  resultGuard: (row: Row) => Row;
  paidUpdates: (row: Row, facts: ResultFacts, amount: number) => Row;
  failedUpdates: (row: Row, facts: ResultFacts, reason: string, received: number | null) => Row;
  /** Columns that must still match for prompt-start writes (rejected, unclear, accepted). */
  pendingGuard: (attempt: number) => Row;
  rejectedUpdates: (row: Row, attempt: number, message: string) => Row;
  onPaid?: (db: SupabaseClient, row: Row) => Promise<void>;
}

const refFor = (prefix: string) => (row: Row) => `${prefix}-${String(row.id).slice(0, 8).toUpperCase()}`;
const phoneChanges = (facts: ResultFacts) => (facts.phone ? { mpesa_phone: facts.phone } : {});
const paidReceipt = (facts: ResultFacts) => ({
  mpesa_receipt_number: facts.receiptNumber,
  mpesa_transaction_date: facts.transactionDate,
  ...phoneChanges(facts),
});
const attemptsUsedUp = (row: Row) => Number(row.payment_attempts ?? 0) >= 3;

async function setCarUnavailable(db: SupabaseClient, carId: string): Promise<void> {
  const { error } = await db.from("cars").update({ available: false }).eq("id", carId);
  if (error) throw error;
}

const SPECS: Record<PaymentKind, KindSpec> = {
  booking: {
    kind: "booking",
    table: "bookings",
    select:
      "id, profile_id, car_id, status, total_price, checkout_request_id, payment_failure_reason, mpesa_resend_count, mpesa_last_push_at",
    ownerColumn: "profile_id",
    viewRoles: ["super_admin"],
    startRoles: ["super_admin"],
    statusColumn: "status",
    paidStatus: "confirmed",
    failedStatus: "failed",
    checkoutColumn: "checkout_request_id",
    reasonColumn: "payment_failure_reason",
    description: "Car Rental Payment - Cosmara",
    amountFromCaller: false,
    resetOnResend: { status: "pending", checkout_request_id: null, payment_failure_reason: null },
    resendCounter: true,
    usesAttempts: false,
    reference: refFor("Booking"),
    amountFromRow: (row) => Number(row.total_price),
    startBlocker: (row) => {
      if (row.status !== "pending" || row.checkout_request_id || row.payment_failure_reason) {
        return row.payment_failure_reason
          ? PREVIOUS_MAY_BE_PROCESSING
          : "This booking is not awaiting a new payment request.";
      }
      return null;
    },
    reserve: async (db, row) => {
      const claimed = await claimRecord(
        db,
        "bookings",
        row.id,
        { status: "pending", checkout_request_id: null, payment_failure_reason: null },
        { payment_failure_reason: RESERVED_MESSAGE },
      );
      if (!claimed) throw new Refused(409, "Another payment request is already being processed. Check its status before trying again.");
      return 0;
    },
    awaitingResult: (row) =>
      row.status === "pending" || (row.status === "failed" && row.payment_failure_reason === EXPIRED_BOOKING_REASON),
    resultGuard: (row) => ({ status: row.status }),
    paidUpdates: (_row, facts, amount) => ({
      status: "confirmed",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: amount,
      payment_failure_reason: null,
      ...paidReceipt(facts),
    }),
    failedUpdates: (_row, facts, reason, received) => ({
      status: "failed",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: received && received > 0 ? received : null,
      payment_failure_reason: reason,
    }),
    pendingGuard: () => ({ status: "pending" }),
    rejectedUpdates: (_row, _attempt, message) => ({ status: "failed", payment_failure_reason: message }),
    onPaid: async (db, row) => {
      await sendBookingReceipt(db, row.id);
      if (row.car_id) await setCarUnavailable(db, row.car_id);
    },
  },

  airport: {
    kind: "airport",
    table: "airport_pickups",
    select:
      "id, customer_id, status, payment_status, fare_amount, checkout_request_id, payment_failure_reason, mpesa_resend_count, mpesa_last_push_at",
    ownerColumn: "customer_id",
    viewRoles: ["super_admin"],
    startRoles: [],
    statusColumn: "payment_status",
    paidStatus: "paid",
    failedStatus: "failed",
    checkoutColumn: "checkout_request_id",
    reasonColumn: "payment_failure_reason",
    description: "Airport Pickup - Cosmara",
    amountFromCaller: false,
    resetOnResend: {
      status: "pending_payment",
      payment_status: "pending",
      checkout_request_id: null,
      payment_failure_reason: null,
    },
    resendCounter: true,
    usesAttempts: false,
    reference: refFor("Airport"),
    amountFromRow: (row) => Number(row.fare_amount),
    startBlocker: (row) => {
      if (row.status !== "pending_payment" || row.payment_status !== "pending" || row.payment_failure_reason) {
        return row.payment_failure_reason ? PREVIOUS_MAY_BE_PROCESSING : "This airport pickup is not awaiting payment.";
      }
      return null;
    },
    reserve: async (db, row) => {
      const claimed = await claimRecord(
        db,
        "airport_pickups",
        row.id,
        { payment_status: "pending", checkout_request_id: null, payment_failure_reason: null },
        { payment_failure_reason: RESERVED_MESSAGE },
      );
      if (!claimed) throw new Refused(409, "Another payment request is already being processed. Check its status before trying again.");
      return 0;
    },
    awaitingResult: (row) => row.payment_status === "pending",
    resultGuard: () => ({ payment_status: "pending" }),
    paidUpdates: (_row, facts, amount) => ({
      status: "requested",
      payment_status: "paid",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: amount,
      payment_failure_reason: null,
      ...paidReceipt(facts),
    }),
    failedUpdates: (_row, facts, reason, received) => ({
      status: "payment_failed",
      payment_status: "failed",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: received && received > 0 ? received : null,
      payment_failure_reason: reason,
    }),
    pendingGuard: () => ({ payment_status: "pending" }),
    rejectedUpdates: (_row, _attempt, message) => ({
      status: "payment_failed",
      payment_status: "failed",
      payment_failure_reason: message,
    }),
    onPaid: async (db, row) => {
      await sendPickupReceipt(db, row.id);
    },
  },

  wedding: {
    kind: "wedding",
    table: "wedding_event_requests",
    select:
      "id, customer_id, status, quote_amount, payment_status, paid_amount, payment_attempts, checkout_request_id, payment_failure_reason",
    ownerColumn: "customer_id",
    viewRoles: ["super_admin"],
    startRoles: ["super_admin"],
    statusColumn: "payment_status",
    paidStatus: "paid",
    failedStatus: "failed",
    checkoutColumn: "checkout_request_id",
    reasonColumn: "payment_failure_reason",
    description: "Wedding Transport - Cosmara",
    amountFromCaller: false,
    // The reserve function sets payment_status to pending. It must not be
    // reset to pending here, because the start check refuses a pending quote.
    resetOnResend: { checkout_request_id: null, payment_failure_reason: null },
    resendCounter: false,
    usesAttempts: true,
    reference: refFor("Wedding"),
    amountFromRow: (row) => Number(row.quote_amount),
    startBlocker: (row) => {
      if (
        row.status !== "quoted" ||
        row.payment_status === "paid" ||
        row.payment_status === "pending" ||
        Number(row.paid_amount ?? 0) > 0 ||
        attemptsUsedUp(row) ||
        !row.quote_amount
      ) {
        return attemptsUsedUp(row)
          ? "The three M-Pesa payment attempts have been used. This enquiry is closed."
          : "This wedding quote is not awaiting payment.";
      }
      return null;
    },
    reserve: (db, row, phone) => reserveAttempt(db, "wedding_event_requests", row, { mpesa_phone: phone }),
    awaitingResult: (row, attempt) =>
      row.status === "quoted" && row.payment_status === "pending" && (attempt === undefined || Number(row.payment_attempts) === attempt),
    resultGuard: (row) => ({ status: "quoted", payment_status: "pending", payment_attempts: row.payment_attempts }),
    paidUpdates: (_row, facts, amount) => ({
      status: "confirmed",
      payment_status: "paid",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: amount,
      payment_failure_reason: null,
      ...paidReceipt(facts),
    }),
    failedUpdates: (row, facts, reason, received) => ({
      status: attemptsUsedUp(row) ? "spam" : "quoted",
      payment_status: "failed",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: received && received > 0 ? received : null,
      payment_failure_reason: reason,
    }),
    pendingGuard: () => ({ status: "quoted", payment_status: "pending" }),
    rejectedUpdates: (_row, attempt, message) => ({
      status: attempt >= 3 ? "spam" : "quoted",
      payment_status: "failed",
      payment_failure_reason: message,
    }),
  },

  tour: {
    kind: "tour",
    table: "tour_requests",
    select: "id, status, final_amount, payment_status, payment_attempts, checkout_request_id, payment_failure_reason",
    ownerColumn: null,
    viewRoles: ["super_admin"],
    startRoles: ["super_admin"],
    statusColumn: "payment_status",
    paidStatus: "paid",
    failedStatus: "failed",
    checkoutColumn: "checkout_request_id",
    reasonColumn: "payment_failure_reason",
    description: "Tour Payment - Cosmara",
    amountFromCaller: false,
    resetOnResend: {},
    resendCounter: false,
    usesAttempts: true,
    reference: refFor("Tour"),
    amountFromRow: (row) => Number(row.final_amount),
    startBlocker: (row) => {
      if (
        row.status !== "awaiting_payment" ||
        !row.final_amount ||
        row.payment_status === "pending" ||
        row.payment_status === "paid" ||
        attemptsUsedUp(row)
      ) {
        return attemptsUsedUp(row) ? "The three M-Pesa payment attempts have been used." : "This tour request is not ready for payment.";
      }
      return null;
    },
    reserve: (db, row, phone) =>
      reserveAttempt(db, "tour_requests", row, { mpesa_phone: phone, updated_at: new Date().toISOString() }),
    awaitingResult: (row, attempt) =>
      row.status === "awaiting_payment" && row.payment_status === "pending" && (attempt === undefined || Number(row.payment_attempts) === attempt),
    resultGuard: (row) => ({ status: "awaiting_payment", payment_status: "pending", payment_attempts: row.payment_attempts }),
    paidUpdates: (_row, facts, amount) => ({
      status: "paid",
      payment_status: "paid",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: amount,
      payment_failure_reason: null,
      ...paidReceipt(facts),
    }),
    failedUpdates: (_row, facts, reason, received) => ({
      payment_status: "failed",
      checkout_request_id: facts.checkoutRequestId,
      paid_amount: received && received > 0 ? received : null,
      payment_failure_reason: reason,
    }),
    pendingGuard: (attempt) => ({ status: "awaiting_payment", payment_status: "pending", payment_attempts: attempt }),
    rejectedUpdates: (_row, _attempt, message) => ({ payment_status: "failed", payment_failure_reason: message }),
  },

  facilitator: {
    kind: "facilitator",
    table: "bookings",
    select: "id, status, additional_fee_status, additional_fee_amount, facilitator_checkout_id",
    ownerColumn: null,
    viewRoles: ["facilitator", "super_admin"],
    startRoles: ["facilitator", "super_admin"],
    statusColumn: "additional_fee_status",
    paidStatus: "confirmed",
    failedStatus: "failed",
    checkoutColumn: "facilitator_checkout_id",
    reasonColumn: "additional_fee_reason",
    description: "Additional Fees - Cosmara",
    amountFromCaller: true,
    resetOnResend: {},
    resendCounter: false,
    usesAttempts: false,
    reference: (_row, input) => (input.reference ?? "Fee").slice(0, 12),
    amountFromRow: (row) => Number(row.additional_fee_amount),
    startBlocker: (row) => {
      if (row.status !== "confirmed") return "This booking is not eligible for an additional charge.";
      if (row.additional_fee_status === "pending") return "An additional-fee payment is already pending for this booking.";
      return null;
    },
    reserve: async (db, row, _phone, amount) => {
      // A fee may be re-requested when it is empty or failed, never while it is pending.
      const { data, error } = await db
        .from("bookings")
        .update({
          additional_fee_status: "pending",
          additional_fee_amount: amount,
          additional_fee_reason: null,
          facilitator_checkout_id: null,
        })
        .eq("id", row.id)
        .eq("status", "confirmed")
        .or("additional_fee_status.is.null,additional_fee_status.neq.pending")
        .select("id")
        .maybeSingle();
      if (error || !data) {
        throw new Refused(409, "Another payment is already pending for this booking. Refresh and check its status.");
      }
      return 0;
    },
    awaitingResult: (row) => row.additional_fee_status === "pending",
    resultGuard: () => ({ additional_fee_status: "pending" }),
    paidUpdates: (_row, facts, amount) => ({
      additional_fee_status: "confirmed",
      facilitator_checkout_id: facts.checkoutRequestId,
      additional_fee_receipt: facts.receiptNumber,
      additional_fee_amount: amount,
      additional_fee_reason: null,
    }),
    failedUpdates: (row, facts, reason, received) => ({
      additional_fee_status: "failed",
      facilitator_checkout_id: facts.checkoutRequestId,
      additional_fee_amount: received && received > 0 ? received : row.additional_fee_amount,
      additional_fee_reason: reason,
    }),
    pendingGuard: () => ({ additional_fee_status: "pending" }),
    rejectedUpdates: (_row, _attempt, message) => ({ additional_fee_status: "failed", additional_fee_reason: message }),
  },
};

/** Order used when a callback arrives without the type and id in its URL. */
const LEGACY_LOOKUP_ORDER: PaymentKind[] = ["booking", "facilitator", "airport", "wedding", "tour"];

// ─── Settlement ─────────────────────────────────────────────────────────────

const expectedAmount = (spec: KindSpec, row: Row) => Math.ceil(spec.amountFromRow(row));
const isPayable = (amount: number) => Number.isSafeInteger(Math.ceil(amount)) && amount >= 1;

function failureMessage(facts: ResultFacts, expected: number, kind: PaymentKind): string {
  if (facts.resultCode !== 0) return getFailureReason(facts.resultCode, facts.resultDesc);
  const received = facts.amountReceived;
  if (kind === "facilitator" && received !== null && received > 0) {
    return `M-Pesa received KSh ${received.toLocaleString("en-KE")}, but the expected fee was KSh ${expected.toLocaleString("en-KE")}. Contact support to reconcile the payment.`;
  }
  return UNVERIFIED;
}

/** The status the client reads when nothing changed: the record's own state. */
function snapshot(spec: KindSpec, row: Row): StatusBody {
  const status = String(row[spec.statusColumn] ?? "pending");
  const pending = status === "pending";
  return {
    status,
    pending,
    reason: pending ? null : ((row[spec.reasonColumn] as string | null) ?? null),
    receiptNumber: null,
    amount: null,
  };
}

/**
 * Records one Daraja result against one record. Used by the callback and by
 * status checks, so both follow the same rules: a result is paid only when M-Pesa
 * reports success for exactly the amount owed, and each record settles once.
 */
async function applyResult(db: SupabaseClient, spec: KindSpec, row: Row, facts: ResultFacts): Promise<StatusBody> {
  const checkoutOnRecord = row[spec.checkoutColumn] as string | null;
  if (
    !spec.awaitingResult(row, facts.attempt) ||
    (checkoutOnRecord && checkoutOnRecord !== facts.checkoutRequestId)
  ) {
    return snapshot(spec, row);
  }

  const expected = expectedAmount(spec, row);
  const received = facts.amountReceived;
  const paid = facts.resultCode === 0 && received !== null && received === expected;
  const failure = failureMessage(facts, expected, spec.kind);
  const changes = paid
    ? spec.paidUpdates(row, facts, expected)
    : spec.failedUpdates(row, facts, failure, received);

  const { changed, error } = await updateWhere(db, spec.table, row.id, spec.resultGuard(row), changes);
  if (error) throw error;
  if (changed === 0) {
    // Another check or callback settled it first. Report what is stored now.
    const latest = await loadRow(db, spec, row.id);
    return snapshot(spec, latest ?? row);
  }

  if (paid && spec.onPaid) {
    try {
      await spec.onPaid(db, row);
    } catch (sideEffectError) {
      console.error(`[payments] ${spec.kind} ${row.id} is paid, but a follow-up step failed:`, sideEffectError);
    }
  }

  return {
    status: paid ? spec.paidStatus : spec.failedStatus,
    pending: false,
    reason: paid ? null : failure,
    receiptNumber: paid ? facts.receiptNumber : null,
    amount: paid ? expected : null,
    settled: true,
  };
}

/** Asks Daraja about a record that is still pending, then records the answer. */
async function settleFromQuery(db: SupabaseClient, spec: KindSpec, row: Row): Promise<StatusBody> {
  const checkoutId = row[spec.checkoutColumn] as string | null;
  if (row[spec.statusColumn] !== "pending" || !checkoutId) return snapshot(spec, row);

  const query = await queryStkPrompt(checkoutId);
  if (query.state === "pending") return snapshot(spec, row);

  const facts: ResultFacts =
    query.state === "paid"
      ? {
          checkoutRequestId: checkoutId,
          resultCode: 0,
          resultDesc: null,
          receiptNumber: query.receiptNumber,
          transactionDate: query.transactionDate,
          phone: null,
          amountReceived: expectedAmount(spec, row),
        }
      : {
          checkoutRequestId: checkoutId,
          resultCode: query.resultCode,
          resultDesc: query.resultDesc,
          receiptNumber: null,
          transactionDate: null,
          phone: null,
          amountReceived: null,
        };
  return applyResult(db, spec, row, facts);
}

function factsFromCallback(callback: StkCallback, attempt?: number): ResultFacts {
  const items = callback.CallbackMetadata?.Item;
  const item = (name: string) => items?.find((entry) => entry.Name === name)?.Value ?? null;
  const rawAmount = item("Amount");
  const amount = rawAmount === null ? NaN : Number(rawAmount);
  return {
    checkoutRequestId: callback.CheckoutRequestID,
    resultCode: callback.ResultCode,
    resultDesc: asText(callback.ResultDesc),
    receiptNumber: asText(item("MpesaReceiptNumber")),
    transactionDate: asText(item("TransactionDate")),
    phone: asText(item("PhoneNumber")),
    amountReceived: Number.isFinite(amount) ? amount : null,
    attempt,
  };
}

// ─── Public API ─────────────────────────────────────────────────────────────

function fail(httpStatus: number, error: string, paymentMayBePending = false): Reply<InitiateBody> {
  return { httpStatus, body: paymentMayBePending ? { error, paymentMayBePending: true } : { error } };
}

function callbackUrl(kind: PaymentKind, id: string, attempt: number): string {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  const key = process.env.MPESA_CALLBACK_SECRET;
  if (!base || !key) throw new Refused(500, "M-Pesa callback configuration is incomplete.");
  const params = new URLSearchParams({ key, type: kind, id });
  if (attempt > 0) params.set("attempt", String(attempt));
  return `${base}/api/mpesa/callback?${params}`;
}

/**
 * Starts a payment: authorises the caller, reserves the record, sends the
 * prompt and saves the checkout reference. Every failure path leaves the
 * record in a state a retry or a check can explain.
 */
export async function initiatePayment(input: InitiateInput): Promise<Reply<InitiateBody>> {
  const spec = SPECS[input.kind];
  const db = adminClient();
  try {
    if (!input.actorId) return fail(401, "Sign in to continue with this payment.");

    const row = await loadRow(db, spec, input.id);
    if (!row) return fail(404, "Payment record not found.");
    if (!(await mayAct(db, spec, row, input.actorId, spec.startRoles))) {
      return fail(403, "You are not authorized to collect payment for this record.");
    }

    const blocker = spec.startBlocker(row);
    if (blocker) return fail(409, blocker);

    const amount = spec.amountFromCaller ? Number(input.amount) : spec.amountFromRow(row);
    if (!isPayable(amount)) return fail(409, "This record has an invalid payment amount. Contact support.");

    const phone = formatKenyanPhone(input.phone);
    if (!phone) return fail(400, "Enter a valid Kenyan M-Pesa phone number.");

    // Check configuration and the token before reserving anything. If Daraja is
    // unreachable, nothing is reserved and no prompt is sent.
    callbackUrl(input.kind, input.id, 0);
    await accessToken();

    const attempt = await spec.reserve(db, row, phone, amount);

    let stk: StkPushResult;
    try {
      stk = await sendStkPrompt({
        phone,
        amount: Math.ceil(amount),
        reference: spec.reference(row, input),
        description: spec.description,
        callbackUrl: callbackUrl(input.kind, input.id, attempt),
      });
    } catch (error) {
      // No answer means the prompt may still arrive. Never record this as a failure.
      console.warn(`[payments] ${input.kind} ${input.id}: no answer from M-Pesa`, error);
      await markUncertain(db, spec, input.id, attempt, SENT_UNCERTAIN);
      return fail(502, `${SENT_UNCERTAIN} (${error instanceof Error ? error.message : "no answer"})`, true);
    }

    if (stk.rejected) {
      const { error } = await writeIfPending(db, spec, input.id, attempt, spec.rejectedUpdates(row, attempt, stk.message));
      if (error) throw error;
      return fail(502, stk.message);
    }

    if (!stk.checkoutRequestId) {
      await markUncertain(db, spec, input.id, attempt, NO_REFERENCE);
      return fail(502, NO_REFERENCE, true);
    }

    const saved = await writeIfPending(db, spec, input.id, attempt, {
      [spec.checkoutColumn]: stk.checkoutRequestId,
      [spec.reasonColumn]: null,
    });
    if (saved.error) {
      console.error(`[payments] Could not save the checkout reference for ${input.kind} ${input.id}:`, saved.error);
      await markUncertain(db, spec, input.id, attempt, TRACKING_NOT_SAVED);
      return fail(502, TRACKING_NOT_SAVED, true);
    }
    if (saved.changed === 0) {
      // Nothing matched. If the result already arrived, the payment is settled and is fine.
      const latest = await loadRow(db, spec, input.id);
      if (latest && latest[spec.statusColumn] === "pending") {
        await markUncertain(db, spec, input.id, attempt, TRACKING_NOT_SAVED);
        return fail(502, TRACKING_NOT_SAVED, true);
      }
    }

    return {
      httpStatus: 200,
      body: { success: true, checkoutRequestId: stk.checkoutRequestId, merchantRequestId: stk.merchantRequestId ?? undefined },
    };
  } catch (error) {
    if (error instanceof Refused) return fail(error.httpStatus, error.message);
    if (error instanceof DarajaUnavailableError) return fail(502, error.message);
    console.error(`[payments] initiate ${input.kind} ${input.id} failed:`, error);
    return fail(500, "The payment could not be started. Please try again.");
  }
}

/** Checks one payment with Daraja and records the result. A Daraja outage reports "still pending", never a failure. */
export async function checkPayment(
  kind: PaymentKind,
  id: string,
  actorId: string | null,
  options: { system?: boolean } = {},
): Promise<Reply<StatusBody | { error: string; pending?: boolean }>> {
  const spec = SPECS[kind];
  const db = adminClient();
  try {
    const row = await loadRow(db, spec, id);
    if (!row) return { httpStatus: 404, body: { error: "Payment not found." } };
    if (!options.system) {
      if (!actorId) return { httpStatus: 401, body: { error: "Sign in to check payment status." } };
      if (!(await mayAct(db, spec, row, actorId, spec.viewRoles))) {
        return { httpStatus: 403, body: { error: "Not authorized to check this payment." } };
      }
    }
    return { httpStatus: 200, body: await settleFromQuery(db, spec, row) };
  } catch (error) {
    if (error instanceof DarajaUnavailableError) {
      console.warn(`[payments] status ${kind} ${id}: ${error.message}`);
      return {
        httpStatus: 502,
        body: { status: "pending", pending: true, reason: null, receiptNumber: null, amount: null, error: error.message },
      };
    }
    console.error(`[payments] status ${kind} ${id} failed:`, error);
    return { httpStatus: 502, body: { error: "Could not check the M-Pesa payment status.", pending: true } };
  }
}

/** Records a result Daraja posted to the callback URL. Throws when the write fails, so Daraja retries it. */
export async function applyCallback(callback: StkCallback, hint: CallbackHint | null): Promise<void> {
  const db = adminClient();

  if (hint) {
    const spec = SPECS[hint.kind];
    const row = await loadRow(db, spec, hint.id);
    if (row) await applyCallbackToRow(db, spec, row, callback, hint.attempt);
    return;
  }

  for (const kind of LEGACY_LOOKUP_ORDER) {
    const spec = SPECS[kind];
    const { data, error } = await db
      .from(spec.table)
      .select(spec.select)
      .eq(spec.checkoutColumn, callback.CheckoutRequestID)
      .maybeSingle();
    if (error) throw error;
    if (data) {
      const row = data as Row;
      await applyCallbackToRow(db, spec, row, callback, spec.usesAttempts ? Number(row.payment_attempts) : undefined);
      return;
    }
  }
}

async function applyCallbackToRow(db: SupabaseClient, spec: KindSpec, row: Row, callback: StkCallback, attempt?: number) {
  // A late callback for a booking that is already confirmed still makes sure its car is off the market.
  if (spec.kind === "booking" && row.status === "confirmed" && row.car_id) {
    await setCarUnavailable(db, row.car_id);
    return;
  }
  await applyResult(db, spec, row, factsFromCallback(callback, attempt));
}

/** Sends a fresh prompt once the previous one has ended. Never sends a second prompt while the first may still be open. */
export async function resendPrompt(input: {
  kind: PaymentKind;
  id: string;
  phone: string;
  actorId: string | null;
}): Promise<Reply<ResendBody>> {
  if (!RESENDABLE_KINDS.includes(input.kind)) {
    return { httpStatus: 400, body: { state: "failed", error: "This payment cannot be resent." } };
  }
  const spec = SPECS[input.kind];
  const db = adminClient();
  try {
    if (!input.actorId) return { httpStatus: 401, body: { state: "failed", error: "Sign in to request a new prompt." } };
    const row = await loadRow(db, spec, input.id);
    if (!row) return { httpStatus: 404, body: { state: "failed", error: "Payment not found." } };
    if (!(await mayAct(db, spec, row, input.actorId, spec.viewRoles))) {
      return { httpStatus: 403, body: { state: "failed", error: "Not authorized to request a new prompt." } };
    }

    // 1. The previous prompt must have ended.
    if (row[spec.checkoutColumn]) {
      const check = await settleFromQuery(db, spec, row);
      if (check.pending) {
        return {
          httpStatus: 409,
          body: {
            state: "open",
            error: "The previous M-Pesa prompt may still be open. Approve it on your phone, or wait a few minutes before requesting another.",
          },
        };
      }
      if (check.status !== spec.failedStatus) return { httpStatus: 200, body: { state: "paid", status: check.status } };
    } else if (String(row[spec.statusColumn]) !== spec.failedStatus) {
      return {
        httpStatus: 409,
        body: { state: "open", error: "A previous request may still be processing. Wait a few minutes before requesting another prompt." },
      };
    }

    // 2. Limits.
    const count = Number(row.mpesa_resend_count ?? 0);
    if (spec.resendCounter) {
      if (count >= MAX_RESENDS) {
        return { httpStatus: 429, body: { state: "failed", error: "You have used all prompt resends for this payment. Contact support." } };
      }
      const lastPush = row.mpesa_last_push_at ? Date.parse(String(row.mpesa_last_push_at)) : 0;
      if (lastPush && Date.now() - lastPush < RESEND_COOLDOWN_MS) {
        return { httpStatus: 429, body: { state: "failed", error: "Please wait a minute before requesting another prompt." } };
      }
    } else if (attemptsUsedUp(row)) {
      return { httpStatus: 429, body: { state: "failed", error: "You have used all prompt attempts for this quote. Contact support." } };
    }

    // 3. Reset the record. The guard means two resend clicks cannot both start a prompt.
    const changes: Row = { ...spec.resetOnResend };
    if (spec.resendCounter) {
      changes.mpesa_resend_count = count + 1;
      changes.mpesa_last_push_at = new Date().toISOString();
    }
    const reset = await updateWhere(db, spec.table, input.id, { [spec.statusColumn]: spec.failedStatus }, changes);
    if (reset.error) throw reset.error;
    if (reset.changed === 0) {
      return { httpStatus: 409, body: { state: "open", error: "A new prompt is already being prepared. Please wait." } };
    }

    // 4. Send it through the same engine, so every rule and timeout applies again.
    const started = await initiatePayment({
      kind: input.kind,
      id: input.id,
      phone: input.phone,
      actorId: input.actorId,
    });
    if (started.httpStatus === 200) return { httpStatus: 200, body: { state: "sent" } };
    if (started.body.paymentMayBePending) {
      return { httpStatus: 502, body: { state: "open", error: started.body.error } };
    }
    return { httpStatus: started.httpStatus, body: { state: "failed", error: started.body.error } };
  } catch (error) {
    if (error instanceof DarajaUnavailableError) {
      // We cannot tell whether the old prompt ended, so the customer is told to wait.
      return { httpStatus: 502, body: { state: "open", error: error.message } };
    }
    console.error(`[payments] resend ${input.kind} ${input.id} failed:`, error);
    return { httpStatus: 500, body: { state: "failed", error: "Could not request a new prompt. Please try again." } };
  }
}

/** Settles payments whose customer closed the page before the result arrived. Run it on a schedule. */
export async function reconcilePendingPayments(): Promise<Record<string, { checked: number; settled: number; errors: number }>> {
  const db = adminClient();
  const summary: Record<string, { checked: number; settled: number; errors: number }> = {};
  for (const kind of PAYMENT_KINDS) {
    const spec = SPECS[kind];
    const counts = { checked: 0, settled: 0, errors: 0 };
    const { data, error } = await db
      .from(spec.table)
      .select("id")
      .eq(spec.statusColumn, "pending")
      .not(spec.checkoutColumn, "is", null)
      .limit(RECONCILE_BATCH);
    if (error) {
      console.error(`[payments] Could not list ${kind} payments:`, error);
      summary[kind] = { ...counts, errors: 1 };
      continue;
    }
    for (const row of (data ?? []) as Row[]) {
      counts.checked += 1;
      try {
        const reply = await checkPayment(kind, row.id, null, { system: true });
        if ("settled" in reply.body && reply.body.settled) counts.settled += 1;
      } catch {
        counts.errors += 1;
      }
    }
    summary[kind] = counts;
  }
  return summary;
}
