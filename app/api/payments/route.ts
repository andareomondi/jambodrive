import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkPayment, initiatePayment, resendPrompt } from "@/lib/payments";
import { PAYMENT_KINDS, type PaymentKind } from "@/lib/paystack";

export const maxDuration = 60;

type Action = "initiate" | "status" | "resend";
const ACTIONS: Action[] = ["initiate", "status", "resend"];

/**
 * The only payment endpoint the browser calls. It takes no amount: every payment is
 * charged the amount on its record, so the price cannot be changed from the client.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "The request body must be JSON." }, { status: 400 });
  }

  const action = body.action as Action;
  const kind = body.kind as PaymentKind;
  const id = typeof body.id === "string" ? body.id : "";
  if (!ACTIONS.includes(action) || !PAYMENT_KINDS.includes(kind) || !id) {
    return NextResponse.json({ error: "A valid action, payment kind and record id are required." }, { status: 400 });
  }

  const phone = typeof body.phone === "string" && body.phone ? body.phone : null;
  const session = await createClient();
  const {
    data: { user },
  } = await session.auth.getUser();
  const actorId = user?.id ?? null;
  if (!actorId) {
    return NextResponse.json(
      { success: false, error: "Sign in to pay. Your booking is saved." },
      { status: 401 },
    );
  }

  const reply =
    action === "initiate"
      ? await initiatePayment({ kind, id, phone, actorId })
      : action === "status"
        ? await checkPayment(kind, id, actorId)
        : await resendPrompt({ kind, id, phone, actorId });

  return NextResponse.json(reply.body, { status: reply.httpStatus });
}
