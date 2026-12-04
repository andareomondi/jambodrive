import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  PAYMENT_KINDS,
  checkPayment,
  initiatePayment,
  resendPrompt,
  type PaymentKind,
} from "@/lib/payments";

/**
 * The only payment endpoint the app calls. Daraja can take up to two minutes per
 * call, and an initiation may make two, so the route is allowed three minutes.
 */
export const maxDuration = 180;

type Action = "initiate" | "status" | "resend";
const ACTIONS: Action[] = ["initiate", "status", "resend"];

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
    return NextResponse.json(
      { error: "A valid action, payment kind and record id are required." },
      { status: 400 },
    );
  }

  const phone = typeof body.phone === "string" ? body.phone : "";
  const session = await createClient();
  const {
    data: { user },
  } = await session.auth.getUser();
  const actorId = user?.id ?? null;

  const reply =
    action === "initiate"
      ? await initiatePayment({
          kind,
          id,
          phone,
          amount: typeof body.amount === "number" ? body.amount : undefined,
          reference: typeof body.reference === "string" ? body.reference : undefined,
          actorId,
          session,
        })
      : action === "status"
        ? await checkPayment(kind, id, actorId)
        : await resendPrompt({ kind, id, phone, actorId, session });

  return NextResponse.json(reply.body, { status: reply.httpStatus });
}
