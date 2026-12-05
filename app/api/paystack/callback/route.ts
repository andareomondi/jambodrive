import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { createAdminClient } from "@/lib/payments-admin";
import { settlePaystackPayment, PAYSTACK_RECORD_CONFIG, type PaymentKind } from "@/lib/paystack";

export const runtime = "nodejs";

/**
 * The public address of the site, e.g. https://cosmara.co.ke. Redirects must use
 * this, not request.url: behind a reverse proxy the server sees its own internal
 * address (such as https://localhost:8080) and redirects the customer there.
 *
 * Set APP_PUBLIC_URL on the server. It is read at runtime, so it works without a rebuild.
 */
function publicOrigin(request: NextRequest): string {
  const configured = (process.env.APP_PUBLIC_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/$/, "");
  if (configured) return configured;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : request.nextUrl.origin;
}

/**
 * Short, URL-safe codes for why a payment did not confirm. The dashboard maps
 * each to a plain-language toast; none of this repeats a raw Paystack or
 * database error to the customer.
 */
type FailureReason = "missing_reference" | "unrecognized" | "not_successful" | "error";

function redirectResult(request: NextRequest, outcome: "success" | FailureReason) {
  const url = new URL("/dashboard", publicOrigin(request));
  if (outcome === "success") {
    url.searchParams.set("payment", "success");
  } else {
    url.searchParams.set("payment", "failed");
    url.searchParams.set("reason", outcome);
  }
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? request.nextUrl.searchParams.get("trxref");
  if (!reference) {
    return redirectResult(request, "missing_reference");
  }

  try {
    const transaction = await verifyPaystackTransaction(reference);
    const metadata = transaction.metadata as Record<string, unknown> | null;
    const kind = metadata?.payment_kind as PaymentKind | undefined;
    const id = typeof metadata?.record_id === "string" ? metadata.record_id : null;

    if (!kind || !id || !(kind in PAYSTACK_RECORD_CONFIG)) {
      return redirectResult(request, "unrecognized");
    }

    await settlePaystackPayment(createAdminClient(), kind, id);
    return redirectResult(request, transaction.status === "success" ? "success" : "not_successful");
  } catch (error) {
    console.error("[Paystack callback] Verification failed:", error);
    return redirectResult(request, "error");
  }
}
