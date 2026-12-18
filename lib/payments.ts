import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/payments-admin";
import {
  PAYMENT_KINDS,
  PAYSTACK_RECORD_CONFIG,
  initializePaystackTransaction,
  newPaymentReference,
  settleLatest,
  type PaymentKind,
  type PaymentStatusResult,
} from "@/lib/paystack";

export { PAYMENT_KINDS };
export type { PaymentKind, PaymentStatusResult };

export interface InitiateInput {
  kind: PaymentKind;
  id: string;
  phone?: string | null;
  /** The signed-in user making the request, or null for anonymous public requests. */
  actorId: string | null;
  /**
   * Facilitator fees only. The facilitator action works the amount out on the server
   * and passes it here. The public route never sets it: every other payment is
   * charged the amount stored on its record.
   */
  amountKes?: number;
}

export interface InitiateBody {
  success: boolean;
  authorizationUrl?: string;
  checkoutRequestId?: string;
  merchantRequestId?: string;
  /** True when an earlier checkout for this record was already paid. Nothing new was charged. */
  alreadyPaid?: boolean;
  error?: string;
}

export interface ResendBody {
  state: "sent" | "paid" | "failed";
  status?: string;
  error?: string;
  authorizationUrl?: string;
}

export interface Reply<T> {
  httpStatus: number;
  body: T;
}

/** What the browser polls. A failure to reach Paystack adds an error message. */
export type PaymentStatusBody = PaymentStatusResult & { error?: string };

type Row = Record<string, unknown>;

const STAFF_ROLES = ["facilitator", "super_admin"];

function reply<T>(httpStatus: number, body: T): Reply<T> {
  return { httpStatus, body };
}

function notFoundStatus(reason: string): PaymentStatusBody {
  return { status: "failed", pending: false, paid: false, reason, receiptNumber: null, amount: null, settled: false };
}

/** Owners pay and check their own records. Facilitator fees are collected by staff. */
async function canActOnRecord(
  admin: SupabaseClient,
  kind: PaymentKind,
  record: Row,
  actorId: string | null,
): Promise<boolean> {
  if (!actorId) return false;

  const { data: profile } = await admin.from("profiles").select("role").eq("id", actorId).maybeSingle();
  const role = typeof profile?.role === "string" ? profile.role : null;

  if (kind === "facilitator") return role !== null && STAFF_ROLES.includes(role);

  const ownerColumn = PAYSTACK_RECORD_CONFIG[kind].ownerColumn;
  if (!ownerColumn) return true;
  const owner = record[ownerColumn];
  if (!owner || owner === actorId) return true;
  return role === "super_admin";
}

async function customerEmail(admin: SupabaseClient, record: Row, actorId: string | null) {
  const profileId =
    (typeof record.profile_id === "string" && record.profile_id) ||
    (typeof record.customer_id === "string" && record.customer_id) ||
    actorId;
  if (!profileId) return null;
  const { data } = await admin.from("profiles").select("email").eq("id", profileId).maybeSingle();
  return typeof data?.email === "string" && data.email ? data.email : null;
}

/**
 * Opens a Paystack checkout for one record. If an earlier checkout for the record
 * has already been paid, it is recorded and no new charge is made.
 */
export async function initiatePayment(input: InitiateInput): Promise<Reply<InitiateBody>> {
  try {
    const admin = createAdminClient();
    const config = PAYSTACK_RECORD_CONFIG[input.kind];
    const { data, error } = await admin.from(config.table).select(config.select).eq("id", input.id).maybeSingle();
    if (error) throw error;
    if (!data) return reply(404, { success: false, error: "Payment record not found." });

    const record = data as unknown as Row;
    if (!(await canActOnRecord(admin, input.kind, record, input.actorId))) {
      return reply(403, { success: false, error: "You are not authorized to pay this record." });
    }
    if (input.kind === "booking" && !["pending", "failed"].includes(String(record.status))) {
      return reply(409, { success: false, error: "This booking can no longer be paid." });
    }

    const current = await settleLatest(admin, input.kind, input.id);
    if (current?.paid) return reply(200, { success: true, alreadyPaid: true });

    const amount =
      input.kind === "facilitator" ? Math.round(Number(input.amountKes ?? 0)) : Math.round(config.due(record));
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return reply(400, { success: false, error: "A valid payment amount is required." });
    }

    const email = await customerEmail(admin, record, input.actorId);
    if (!email) {
      return reply(400, { success: false, error: "An email address is required for Paystack checkout." });
    }

    const reference = newPaymentReference(input.kind, input.id);
    const transaction = await initializePaystackTransaction({
      kind: input.kind,
      id: input.id,
      email,
      amountKes: amount,
      phone: input.phone ?? null,
      reference,
    });

    const { error: openError } = await admin.from(config.table).update(config.opened(reference)).eq("id", input.id);
    if (openError) throw openError;

    return reply(200, {
      success: true,
      authorizationUrl: transaction.authorization_url,
      checkoutRequestId: reference,
      merchantRequestId: transaction.access_code,
    });
  } catch (error) {
    console.error("[Paystack] Could not start checkout:", error);
    return reply(500, {
      success: false,
      error: error instanceof Error ? error.message : "Could not start Paystack checkout.",
    });
  }
}

/** The record's current payment state, as the browser polls it. */
export async function checkPayment(kind: PaymentKind, id: string, actorId: string | null): Promise<Reply<PaymentStatusBody>> {
  try {
    const admin = createAdminClient();
    const config = PAYSTACK_RECORD_CONFIG[kind];
    const { data, error } = await admin.from(config.table).select(config.select).eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return reply(404, notFoundStatus("Payment not found."));

    if (!(await canActOnRecord(admin, kind, data as unknown as Row, actorId))) {
      return reply(403, notFoundStatus("Not authorized."));
    }

    const outcome = await settleLatest(admin, kind, id);
    if (!outcome) return reply(404, notFoundStatus("Payment not found."));
    return reply(200, outcome);
  } catch (error) {
    // Paystack can be unreachable. The payment is still open, so report it as pending.
    console.error("[Paystack] Could not check payment:", error);
    return reply(502, {
      status: "pending",
      pending: true,
      paid: false,
      reason: null,
      receiptNumber: null,
      amount: null,
      settled: false,
      error: error instanceof Error ? error.message : "Paystack status is unavailable.",
    });
  }
}

/** A fresh prompt for a payment that did not go through. */
export async function resendPrompt(input: InitiateInput): Promise<Reply<ResendBody>> {
  const started = await initiatePayment(input);
  if (!started.body.success) {
    return reply(started.httpStatus, { state: "failed", error: started.body.error });
  }
  if (started.body.alreadyPaid) return reply(200, { state: "paid", status: "paid" });
  return reply(200, { state: "sent", status: "pending", authorizationUrl: started.body.authorizationUrl });
}
