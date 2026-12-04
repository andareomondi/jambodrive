import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { createAdminClient } from "@/lib/payments-admin";
import { settlePaystackPayment, PAYSTACK_RECORD_CONFIG, type PaymentKind } from "@/lib/paystack";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? request.nextUrl.searchParams.get("trxref");
  if (!reference) {
    return NextResponse.redirect(new URL("/dashboard?payment=failed", request.url));
  }

  try {
    const transaction = await verifyPaystackTransaction(reference);
    const metadata = transaction.metadata as Record<string, unknown> | null;
    const kind = metadata?.payment_kind as PaymentKind | undefined;
    const id = typeof metadata?.record_id === "string" ? metadata.record_id : null;

    if (!kind || !id || !(kind in PAYSTACK_RECORD_CONFIG)) {
      return NextResponse.redirect(new URL("/dashboard?payment=failed", request.url));
    }

    await settlePaystackPayment(createAdminClient(), kind, id);
    return NextResponse.redirect(new URL(transaction.status === "success" ? "/dashboard?payment=success" : "/dashboard?payment=failed", request.url));
  } catch (error) {
    console.error("[Paystack callback] Verification failed:", error);
    return NextResponse.redirect(new URL("/dashboard?payment=failed", request.url));
  }
}
