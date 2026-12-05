import { createAdminClient } from "@/lib/payments-admin";
import {
  PAYMENT_KINDS,
  initializePaystackTransaction,
  settlePaystackPayment,
  verifyPaystackWebhook,
  verifyPaystackTransaction,
  PAYSTACK_RECORD_CONFIG,
  type PaymentKind,
  type InitiateInput,
  type PaymentStatusResult,
} from "@/lib/paystack";

export { PAYMENT_KINDS };
export type { PaymentKind, InitiateInput };

export interface InitiateBody {
  success?: boolean;
  authorizationUrl?: string;
  checkoutRequestId?: string;
  merchantRequestId?: string;
  reference?: string;
  error?: string;
  paymentMayBePending?: boolean;
}

export interface Reply<T> {
  httpStatus: number;
  body: T;
}

export interface ResendBody {
  state: "sent" | "paid" | "open" | "failed";
  status?: string;
  error?: string;
  authorizationUrl?: string;
}

export interface CallbackHint {
  kind: PaymentKind;
  id: string;
  attempt?: number;
}

export interface StkCallback {
  reference?: string;
  status?: string;
  amount?: number;
  CheckoutRequestID?: string;
  ResultCode?: number;
  ResultDesc?: string;
  CallbackMetadata?: { Item: { Name: string; Value: string | number }[] };
}

async function getRecord(kind: PaymentKind, id: string) {
  const admin = createAdminClient();
  const config = PAYSTACK_RECORD_CONFIG[kind];
  const result = await admin.from(config.table).select(config.select).eq("id", id).maybeSingle();
  if (result.error) throw result.error;
  if (!result.data) throw new Error("Payment record not found.");
  return { admin, config, record: result.data as unknown as Record<string, unknown> };
}

async function getCustomerEmail(admin: ReturnType<typeof createAdminClient>, record: Record<string, unknown>, actorId: string | null) {
  if (typeof record.email === "string" && record.email) return record.email;
  const profileId = typeof record.profile_id === "string"
    ? record.profile_id
    : typeof record.customer_id === "string"
      ? record.customer_id
      : actorId;
  if (!profileId) return null;
  const { data } = await admin.from("profiles").select("email").eq("id", profileId).maybeSingle();
  return typeof data?.email === "string" ? data.email : null;
}

export async function initiatePayment(input: InitiateInput): Promise<Reply<InitiateBody>> {
  try {
    const { admin, config, record } = await getRecord(input.kind, input.id);

    if (input.actorId) {
      const owner = config.ownerColumn ? record[config.ownerColumn] : null;
      const { data: profile } = await admin.from("profiles").select("role").eq("id", input.actorId).maybeSingle();
      if (owner && owner !== input.actorId && profile?.role !== "super_admin") {
        return { httpStatus: 403, body: { success: false, error: "You are not authorized to pay this record." } };
      }
    }

    const total = input.amount
      ?? (input.kind === "airport"
        ? Number(record.fare_amount ?? 0)
        : input.kind === "booking" || input.kind === "facilitator"
          ? Number(record.total_price ?? 0)
          : input.kind === "wedding"
            ? Number(record.quote_amount ?? record.paid_amount ?? 0)
            : Number(record.final_amount ?? record.amount ?? 0));

    if (!Number.isFinite(total) || total <= 0) {
      return { httpStatus: 400, body: { success: false, error: "A valid payment amount is required." } };
    }

    const email = await getCustomerEmail(admin, record, input.actorId);
    if (!email) {
      return { httpStatus: 400, body: { success: false, error: "An email address is required for Paystack checkout." } };
    }

    const data = await initializePaystackTransaction({ ...input, email, amount: total });
    const update: Record<string, unknown> = {
      checkout_request_id: data.reference,
      mpesa_phone: input.phone ?? null,
      payment_failure_reason: "Paystack checkout opened. Waiting for confirmation.",
    };

    if (input.kind === "booking" || input.kind === "facilitator") update.status = "pending";
    if (input.kind === "airport") {
      update.status = "pending_payment";
      update.payment_status = "pending";
    }
    if (input.kind === "wedding" || input.kind === "tour") update.payment_status = "pending";

    const { error: updateError } = await admin.from(config.table).update(update).eq("id", input.id);
    if (updateError) throw updateError;

    return {
      httpStatus: 200,
      body: {
        success: true,
        authorizationUrl: data.authorization_url,
        checkoutRequestId: data.reference,
        reference: data.reference,
        merchantRequestId: data.access_code,
      },
    };
  } catch (error) {
    console.error("[Paystack] Could not initialize payment:", error);
    return {
      httpStatus: 500,
      body: { success: false, error: error instanceof Error ? error.message : "Could not start Paystack checkout." },
    };
  }
}

export async function checkPayment(kind: PaymentKind, id: string, actorId: string | null): Promise<Reply<PaymentStatusResult>> {
  try {
    const admin = createAdminClient();
    const config = PAYSTACK_RECORD_CONFIG[kind];
    const { data: record, error } = await admin.from(config.table).select(config.select).eq("id", id).maybeSingle();
    if (error) throw error;
    if (!record) return { httpStatus: 404, body: { status: "failed", pending: false, reason: "Payment not found.", receiptNumber: null, amount: null } };

    if (actorId) {
      const owner = config.ownerColumn ? (record as unknown as Record<string, unknown>)[config.ownerColumn] : null;
      const { data: profile } = await admin.from("profiles").select("role").eq("id", actorId).maybeSingle();
      if (owner && owner !== actorId && profile?.role !== "super_admin") {
        return { httpStatus: 403, body: { status: "failed", pending: false, reason: "Not authorized.", receiptNumber: null, amount: null } };
      }
    }

    const outcome = await settlePaystackPayment(admin, kind, id);
    return { httpStatus: 200, body: outcome };
  } catch (error) {
    console.error("[Paystack] Could not check payment:", error);
    return { httpStatus: 502, body: { status: "pending", pending: true, reason: null, receiptNumber: null, amount: null, error: error instanceof Error ? error.message : "Paystack status is unavailable." } as PaymentStatusResult };
  }
}

export async function resendPrompt(input: InitiateInput): Promise<Reply<ResendBody>> {
  const result = await initiatePayment(input);
  if (result.body.success) {
    return {
      httpStatus: 200,
      body: { state: "sent", status: "pending", authorizationUrl: result.body.authorizationUrl },
    };
  }
  return { httpStatus: result.httpStatus, body: { state: "failed", error: result.body.error } };
}

export async function applyCallback(callback: StkCallback, hint: CallbackHint | null): Promise<PaymentStatusResult> {
  if (!hint?.kind || !hint.id) throw new Error("Paystack callback is missing payment metadata.");
  if (!callback.reference) throw new Error("Paystack callback is missing a transaction reference.");
  const transaction = await verifyPaystackTransaction(callback.reference);
  if (transaction.status !== "success") {
    throw new Error(`Paystack transaction was ${transaction.status}.`);
  }
  const admin = createAdminClient();
  return settlePaystackPayment(admin, hint.kind, hint.id);
}

export async function reconcilePendingPayments(kind: PaymentKind = "booking", limit = 20) {
  const admin = createAdminClient();
  const config = PAYSTACK_RECORD_CONFIG[kind];
  const { data } = await admin.from(config.table).select(config.select).not("checkout_request_id", "is", null).limit(limit);
  let settled = 0;
  for (const row of data ?? []) {
    const outcome = await settlePaystackPayment(admin, kind, String((row as unknown as Record<string, unknown>).id));
    if (outcome.settled) settled += 1;
  }
  return { reconciled: settled };
}

export { verifyPaystackWebhook };
