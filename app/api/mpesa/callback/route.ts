import { NextRequest, NextResponse } from "next/server";
import {
  PAYMENT_KINDS,
  applyCallback,
  type CallbackHint,
  type PaymentKind,
  type StkCallback,
} from "@/lib/payments";

/**
 * Daraja posts results here. The URL is registered with Safaricom, so it stays
 * fixed. Every rule lives in lib/payments.ts.
 */
export const maxDuration = 60;

function reject(message: string, status: number) {
  return NextResponse.json({ ResultCode: 1, ResultDesc: message }, { status });
}

export async function POST(request: NextRequest) {
  const secret = process.env.MPESA_CALLBACK_SECRET;
  if (!secret) return reject("Callback authentication is not configured.", 500);
  if (request.nextUrl.searchParams.get("key") !== secret) return reject("Unauthorized callback.", 401);

  let body: { Body?: { stkCallback?: Partial<StkCallback> } };
  try {
    body = await request.json();
  } catch {
    return reject("Callback body is not valid JSON.", 400);
  }

  const callback = body?.Body?.stkCallback;
  if (
    !callback ||
    typeof callback.CheckoutRequestID !== "string" ||
    !callback.CheckoutRequestID ||
    typeof callback.ResultCode !== "number" ||
    !Number.isFinite(callback.ResultCode)
  ) {
    return reject("Callback is missing valid payment details.", 400);
  }

  const typeParam = request.nextUrl.searchParams.get("type");
  const id = request.nextUrl.searchParams.get("id");
  const attemptParam = request.nextUrl.searchParams.get("attempt");
  const attempt = attemptParam === null ? undefined : Number(attemptParam);
  if (attemptParam !== null && (!Number.isSafeInteger(attempt) || (attempt ?? 0) < 1)) {
    return reject("Callback payment attempt is invalid.", 400);
  }
  if ((typeParam !== null || id !== null) && (!typeParam || !PAYMENT_KINDS.includes(typeParam as PaymentKind) || !id)) {
    return reject("Callback payment reference is invalid.", 400);
  }

  const hint: CallbackHint | null =
    typeParam && id ? { kind: typeParam as PaymentKind, id, attempt } : null;

  try {
    await applyCallback(callback as StkCallback, hint);
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    console.error("[mpesa/callback] Could not record the payment result:", error);
    // A 500 makes Safaricom retry the callback.
    return reject("Payment status could not be saved. Safaricom may retry this callback.", 500);
  }
}
