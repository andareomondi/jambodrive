"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, apiRequest } from "@/lib/api/browser";
import { openPaystackCheckout } from "@/lib/paystack-inline";

/**
 * Shared payment engine for every service (bookings, airport pickups, wedding quotes,
 * tours, shop orders, facilitator fees). Payments run on the Django backend through
 * Paystack; the backend records every outcome, so the page never writes payment state.
 *
 * Rules this engine enforces, so no page can break them by accident:
 *  1. Nothing fails on a timer. A "taking longer than expected" note is shown after
 *     SLOW_NOTICE_MS, and the payment stays open until the backend reports paid or failed.
 *  2. Only a paid or failed status from the backend settles a payment. Pending and
 *     unknown values keep it open.
 *  3. Polling is the only source of truth. Nothing else sets the outcome.
 */

export type MpesaPaymentType = "booking" | "airport" | "wedding" | "tour" | "facilitator" | "shop";
export type MpesaPhase = "idle" | "processing" | "waiting" | "success" | "failed";

export interface MpesaInitiateResult {
  success: boolean;
  authorizationUrl?: string;
  error?: string | null;
  /** True when a prompt may still be open. Never a hard failure. */
  paymentMayBePending?: boolean;
}

export interface MpesaOutcome {
  receiptNumber: string | null;
  amount: number | null;
  reason: string | null;
}

export interface MpesaStartOptions {
  pollType: MpesaPaymentType;
  /** The booking, pickup, wedding request, tour request, shop order or fee record to pay. */
  recordId: string;
  /** Overrides the default start, for flows that open a checkout some other way. */
  initiate?: () => Promise<MpesaInitiateResult>;
  /** Customer phone. Needed to send a new prompt from the resend button. */
  phone?: string | null;
  /** Per-payment callbacks. They override the hook-level ones for this payment only. */
  onPaid?: (outcome: MpesaOutcome) => void | Promise<void>;
  onFailed?: (outcome: MpesaOutcome) => void;
}

/** A checkout state as the backend returns it (snake_case). */
interface BackendPaymentState {
  state?: string;
  authorization_url?: string | null;
  receipt_number?: string | null;
  amount?: number | null;
  failure_reason?: string | null;
  error?: string;
}

interface Run {
  id: number;
  startedAt: number;
  options: MpesaStartOptions | null;
  settled: boolean;
  pollTimer: ReturnType<typeof setTimeout> | null;
  slowTimer: ReturnType<typeof setTimeout> | null;
  resendTimer: ReturnType<typeof setTimeout> | null;
}

const POLL_INTERVAL_MS = 4_000;
const MAX_BACKOFF_MS = 15_000;
const SLOW_NOTICE_MS = 90_000;
/** The resend button appears after this long without a result. */
const RESEND_AFTER_MS = 45_000;
/** After this, we stop auto-checking. The payment still updates on the backend. */
const MAX_POLL_MS = 10 * 60_000;

export const MPESA_DEFAULT_WAITING_MESSAGE =
  "Complete checkout in the Paystack window. We will confirm once Paystack verifies the payment.";

const EMPTY_OUTCOME: MpesaOutcome = { receiptNumber: null, amount: null, reason: null };

/** The backend route that opens a checkout for each kind of payment. */
function payPath(kind: MpesaPaymentType, recordId: string): string {
  switch (kind) {
    case "booking":
      return `/bookings/${recordId}/pay/`;
    case "airport":
      return `/airport/${recordId}/pay/`;
    case "wedding":
      return `/weddings/${recordId}/pay/`;
    case "tour":
      return `/tours/requests/${recordId}/pay/`;
    case "shop":
      return `/shop/orders/${recordId}/pay/`;
    case "facilitator":
      return `/payments/facilitator/${recordId}/resend/`;
  }
}

/** Opens a Paystack checkout for a record on the backend. The amount is always the backend's. */
export async function initiateBackendPayment(
  kind: MpesaPaymentType,
  recordId: string,
  phone?: string | null,
): Promise<MpesaInitiateResult> {
  try {
    const state = await apiRequest<BackendPaymentState>(payPath(kind, recordId), {
      method: "POST",
      body: phone ? { phone } : {},
    });
    if (state.state === "paid") return { success: true, error: null };
    if (state.authorization_url) {
      return { success: true, authorizationUrl: state.authorization_url, error: null };
    }
    return { success: false, error: state.error ?? "Paystack checkout could not start." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Could not start the payment. Check your connection.",
    };
  }
}

export function useMpesaPayment(handlers: {
  onPaid?: (outcome: MpesaOutcome) => void | Promise<void>;
  onFailed?: (outcome: MpesaOutcome) => void;
} = {}) {
  const [phase, setPhase] = useState<MpesaPhase>("idle");
  const [message, setMessage] = useState("");
  const [outcome, setOutcome] = useState<MpesaOutcome>(EMPTY_OUTCOME);
  /** True once the payment has waited past SLOW_NOTICE_MS. The dialog may then be closed. */
  const [slow, setSlow] = useState(false);
  /** True once a resend is allowed: after RESEND_AFTER_MS waiting, or after a failure. */
  const [canResend, setCanResend] = useState(false);

  const lastOptionsRef = useRef<MpesaStartOptions | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const runRef = useRef<Run | null>(null);
  const runCounter = useRef(0);

  const teardown = useCallback((run: Run | null) => {
    if (!run) return;
    run.settled = true;
    if (run.pollTimer) clearTimeout(run.pollTimer);
    if (run.slowTimer) clearTimeout(run.slowTimer);
    if (run.resendTimer) clearTimeout(run.resendTimer);
    run.pollTimer = null;
    run.slowTimer = null;
    run.resendTimer = null;
  }, []);

  const settle = useCallback(
    (run: Run, kind: "paid" | "failed", result: MpesaOutcome) => {
      if (runRef.current !== run || run.settled) return;
      teardown(run);
      setOutcome(result);
      setSlow(false);
      setCanResend(kind === "failed" && Boolean(run.options?.phone));
      if (kind === "paid") {
        setMessage("Your payment was received and verified.");
        setPhase("success");
        const onPaid = run.options?.onPaid ?? handlersRef.current.onPaid;
        void onPaid?.(result);
      } else {
        setMessage(result.reason ?? "The payment could not be completed.");
        setPhase("failed");
        const onFailed = run.options?.onFailed ?? handlersRef.current.onFailed;
        onFailed?.(result);
      }
    },
    [teardown],
  );

  const start = useCallback(
    (options: MpesaStartOptions) => {
      teardown(runRef.current);
      runCounter.current += 1;
      const run: Run = {
        id: runCounter.current,
        startedAt: Date.now(),
        options,
        settled: false,
        pollTimer: null,
        slowTimer: null,
        resendTimer: null,
      };
      runRef.current = run;
      lastOptionsRef.current = options;

      setPhase("processing");
      setMessage("");
      setSlow(false);
      setCanResend(false);
      setOutcome(EMPTY_OUTCOME);

      // The checkout opens as a popup. Polling settles the payment whatever the popup does.
      const openCheckout = (authorizationUrl: string) => {
        setPhase("idle");
        openPaystackCheckout(authorizationUrl, {
          onSuccess: () => {
            if (runRef.current !== run || run.settled) return;
            setPhase("waiting");
            setMessage("Payment received. Confirming it with Paystack...");
          },
          onCancel: () =>
            settle(run, "failed", {
              ...EMPTY_OUTCOME,
              reason: "The payment window was closed before the payment was completed. You can try again.",
            }),
          onError: (reason) => settle(run, "failed", { ...EMPTY_OUTCOME, reason }),
        }).catch((error: Error) => settle(run, "failed", { ...EMPTY_OUTCOME, reason: error.message }));
      };

      // 1. Start the checkout. Its result decides only whether we wait or fail now.
      void (async () => {
        let result: MpesaInitiateResult;
        try {
          result = options.initiate
            ? await options.initiate()
            : await initiateBackendPayment(options.pollType, options.recordId, options.phone);
        } catch (error) {
          result = {
            success: false,
            error: error instanceof Error ? error.message : "Something went wrong.",
          };
        }
        if (runRef.current !== run || run.settled) return;

        if (!result.success && !result.paymentMayBePending) {
          settle(run, "failed", {
            ...EMPTY_OUTCOME,
            reason: result.error ?? "The payment could not be started.",
          });
          return;
        }

        if (result.authorizationUrl) {
          openCheckout(result.authorizationUrl);
        } else {
          setPhase("waiting");
          setMessage(
            result.paymentMayBePending
              ? (result.error ??
                  "A payment prompt may already be open. Do not retry if you approved it; we are checking its status.")
              : MPESA_DEFAULT_WAITING_MESSAGE,
          );
        }

        run.slowTimer = setTimeout(() => {
          if (runRef.current !== run || run.settled) return;
          setSlow(true);
          setMessage(
            "Still waiting for the payment to be confirmed. If you have already paid, do not pay again while we verify it.",
          );
        }, SLOW_NOTICE_MS);

        if (options.phone) {
          run.resendTimer = setTimeout(() => {
            if (runRef.current !== run || run.settled) return;
            setCanResend(true);
          }, RESEND_AFTER_MS);
        }

        // 2. Poll the backend. Pending is normal; only the backend's paid or failed settles.
        const check = async (failures: number) => {
          if (runRef.current !== run || run.settled) return;

          if (Date.now() - run.startedAt > MAX_POLL_MS) {
            setSlow(true);
            setMessage(
              "We stopped checking automatically. Refresh the page to see the latest status, or contact support before retrying.",
            );
            return;
          }

          let nextFailures = failures;
          try {
            const body = await apiRequest<BackendPaymentState>(
              `/payments/${options.pollType}/${options.recordId}/status/`,
            );
            nextFailures = 0;
            if (body.state === "paid") {
              settle(run, "paid", {
                receiptNumber: body.receipt_number ?? null,
                amount: body.amount ?? null,
                reason: null,
              });
              return;
            }
            if (body.state === "failed") {
              settle(run, "failed", {
                receiptNumber: null,
                amount: null,
                reason: body.failure_reason ?? null,
              });
              return;
            }
          } catch (error) {
            nextFailures = failures + 1;
            console.error("[Payment] Could not check status:", error);
          }

          const delay = nextFailures
            ? Math.min(POLL_INTERVAL_MS * 2 ** Math.min(nextFailures, 2), MAX_BACKOFF_MS)
            : POLL_INTERVAL_MS;
          if (runRef.current === run && !run.settled) {
            run.pollTimer = setTimeout(() => void check(nextFailures), delay);
          }
        };
        void check(0);
      })();
    },
    [settle, teardown],
  );

  const reset = useCallback(() => {
    teardown(runRef.current);
    runRef.current = null;
    lastOptionsRef.current = null;
    setPhase("idle");
    setMessage("");
    setSlow(false);
    setCanResend(false);
    setOutcome(EMPTY_OUTCOME);
  }, [teardown]);

  /**
   * Sends a fresh prompt for the same payment. The backend decides whether the
   * previous prompt has ended. This only restarts the engine with that answer.
   */
  const resend = useCallback(() => {
    const previous = lastOptionsRef.current;
    if (!previous?.phone) return;
    start({
      ...previous,
      initiate: async () => {
        try {
          const body = await apiRequest<BackendPaymentState>(
            `/payments/${previous.pollType}/${previous.recordId}/resend/`,
            { method: "POST", body: { phone: previous.phone } },
          );
          if (body.state === "paid") return { success: true, error: null };
          if (body.authorization_url) {
            return { success: true, authorizationUrl: body.authorization_url, error: null };
          }
          return { success: false, error: body.error ?? "Could not send a new prompt." };
        } catch (error) {
          return {
            success: false,
            error: error instanceof ApiError ? error.message : "Could not send a new prompt. Check your connection.",
          };
        }
      },
    });
  }, [start]);

  useEffect(() => {
    return () => teardown(runRef.current);
  }, [teardown]);

  return { phase, message, outcome, slow, canResend, start, resend, reset };
}
