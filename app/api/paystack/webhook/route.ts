import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackWebhook, PAYSTACK_RECORD_CONFIG, settlePaystackPayment, type PaymentKind } from "@/lib/paystack";
import { createAdminClient } from "@/lib/payments-admin";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  if (!verifyPaystackWebhook(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: {
    event?: string;
    data?: { reference?: string; metadata?: Record<string, unknown>; status?: string };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (event.event !== "charge.success" || event.data?.status !== "success") {
    return NextResponse.json({ received: true });
  }

  const kind = event.data.metadata?.payment_kind as PaymentKind | undefined;
  const id = typeof event.data.metadata?.record_id === "string" ? event.data.metadata.record_id : null;
  if (!kind || !id || !(kind in PAYSTACK_RECORD_CONFIG)) {
    return NextResponse.json({ error: "Invalid payment metadata." }, { status: 400 });
  }

  try {
    await settlePaystackPayment(createAdminClient(), kind, id);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[Paystack webhook] Could not settle payment:", error);
    return NextResponse.json({ error: "Could not settle payment." }, { status: 500 });
  }
}
