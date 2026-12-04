import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { createAdminClient } from "@/lib/payments-admin";
import {
  settlePaystackPayment,
  PAYSTACK_RECORD_CONFIG,
  type PaymentKind,
} from "@/lib/paystack";

export const runtime = "nodejs";

/**
 * The public address of the site, e.g. https://cosmara.co.ke. Redirects must use
 * this, not request.url: behind a reverse proxy the server sees its own internal
 * address (such as https://localhost:8080) and redirects the customer there.
 *
 * Set APP_PUBLIC_URL on the server. It is read at runtime, so it works without a rebuild.
 */
function publicOrigin(request: NextRequest): string {
  const configured = (
    process.env.APP_PUBLIC_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    ""
  )
    .trim()
    .replace(/\/$/, "");
  if (configured) return configured;

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : request.nextUrl.origin;
}

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, publicOrigin(request)));
}

export async function GET(request: NextRequest) {
  const reference =
    request.nextUrl.searchParams.get("reference") ??
    request.nextUrl.searchParams.get("trxref");
  if (!reference) {
    return redirectTo(request, "/dashboard?payment=failed");
  }

  try {
    const transaction = await verifyPaystackTransaction(reference);
    const metadata = transaction.metadata as Record<string, unknown> | null;
    const kind = metadata?.payment_kind as PaymentKind | undefined;
    const id =
      typeof metadata?.record_id === "string" ? metadata.record_id : null;

    if (!kind || !id || !(kind in PAYSTACK_RECORD_CONFIG)) {
      return redirectTo(request, "/dashboard?payment=failed");
    }

    await settlePaystackPayment(createAdminClient(), kind, id);
    return redirectTo(
      request,
      transaction.status === "success"
        ? "/dashboard?payment=success"
        : "/dashboard?payment=failed",
    );
  } catch (error) {
    console.error("[Paystack callback] Verification failed:", error);
    return redirectTo(request, "/dashboard?payment=failed");
  }
}
