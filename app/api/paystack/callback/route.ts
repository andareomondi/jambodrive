import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/payments-admin";
import { surfaceUrl } from "@/lib/routing/surfaces";
import {
  UnknownPaymentError,
  isPaymentKind,
  settleTransaction,
  verifyPaystackTransaction,
  type PaymentKind,
} from "@/lib/paystack";

export const runtime = "nodejs";

/**
 * The public address of the site. Redirects must use it, not request.url: behind a
 * reverse proxy the server sees its own internal address.
 */
function publicOrigin(request: NextRequest): string {
  const configured = (process.env.APP_PUBLIC_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/$/, "");
  if (configured) return configured;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : request.nextUrl.origin;
}

type Outcome = "success" | "pending" | "missing_reference" | "unrecognized" | "not_successful" | "error";

/** Fee payments return to the facilitator page; everything else returns to the customer dashboard. */
function redirectTo(request: NextRequest, kind: PaymentKind | null, outcome: Outcome) {
  const url = kind === "facilitator" ? new URL(surfaceUrl("facilitator")) : new URL("/dashboard", publicOrigin(request));
  if (outcome === "pending") {
    // Still with the customer's bank or mobile money provider. The webhook records the result.
    url.searchParams.set("payment", "pending");
  } else {
    url.searchParams.set("payment", outcome === "success" ? "success" : "failed");
    if (outcome !== "success") url.searchParams.set("reason", outcome);
  }
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? request.nextUrl.searchParams.get("trxref");
  if (!reference) return redirectTo(request, null, "missing_reference");

  try {
    const transaction = await verifyPaystackTransaction(reference);
    const kind = transaction.metadata?.payment_kind;
    const outcome = await settleTransaction(createAdminClient(), transaction);
    const result: Outcome = outcome.paid ? "success" : outcome.pending ? "pending" : "not_successful";
    return redirectTo(request, isPaymentKind(kind) ? kind : null, result);
  } catch (error) {
    if (error instanceof UnknownPaymentError) return redirectTo(request, null, "unrecognized");
    console.error("[Paystack callback] Could not record the payment:", error);
    return redirectTo(request, null, "error");
  }
}
