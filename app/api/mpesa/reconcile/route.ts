import { NextRequest, NextResponse } from "next/server";
import { reconcilePendingPayments } from "@/lib/payments";

/**
 * Scheduled cross-check with Daraja. Settles payments whose customer closed the
 * page before the result arrived. Protected by MPESA_RECONCILE_SECRET.
 */
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.MPESA_RECONCILE_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }
  return NextResponse.json({ ok: true, summary: await reconcilePendingPayments() });
}
