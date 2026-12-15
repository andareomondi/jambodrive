import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/payments-admin";
import {
  UnknownPaymentError,
  settleTransaction,
  verifyPaystackTransaction,
  verifyPaystackWebhook,
} from "@/lib/paystack";

export const runtime = "nodejs";

/**
 * Paystack posts here whether or not the customer's browser is still open, so this
 * is what records a payment that the UI never heard about. The payment is confirmed
 * with Paystack's API before anything is written, so the signature is only a gate,
 * not the source of the amount.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (!verifyPaystackWebhook(rawBody, request.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: unknown } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const reference = event.data?.reference;
  if (event.event !== "charge.success" || typeof reference !== "string") {
    return NextResponse.json({ received: true });
  }

  try {
    const transaction = await verifyPaystackTransaction(reference);
    await settleTransaction(createAdminClient(), transaction);
    return NextResponse.json({ received: true });
  } catch (error) {
    // A transaction that matches no record of ours can never be applied. Acknowledge it so
    // Paystack stops retrying. Any other failure returns 500, which makes Paystack retry.
    if (error instanceof UnknownPaymentError) {
      console.warn("[Paystack webhook] Ignored:", error.message);
      return NextResponse.json({ received: true, ignored: true });
    }
    console.error("[Paystack webhook] Could not record the payment:", error);
    return NextResponse.json({ error: "Could not record payment." }, { status: 500 });
  }
}
