"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plane,
  Smartphone,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { createAirportPickupRequest } from "@/lib/actions/airport-pickups";
import { runCustomerAction } from "@/lib/actions/run-customer-action";
import { continueOrSignIn, saveDraft, useRestoreDraft } from "@/lib/booking/draft";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { PaystackPaymentDialog } from "@/components/booking/paystack-payment-dialog";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { BookingStepper } from "@/components/booking/booking-stepper";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AirportPickup, AirportPickupRate } from "@/types";
import { useMpesaPayment } from "@/hooks/use-mpesa-payment";
import { BackToHome } from "@/components/layout/back-to-home";

const SUPPORT_NUMBER = "254758500943";

interface AirportPickupClientProps {
  rates: AirportPickupRate[];
}

function localDateTimeInputString(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}


interface AirportDraft {
  rateId: string;
  arrivalAt: string;
  flightNumber: string;
  passengerCount: string;
  luggageCount: string;
  contactPhone: string;
  customerNotes: string;
}

export function AirportPickupClient({ rates }: AirportPickupClientProps) {
  const [airportCode, setAirportCode] = useState(rates[0]?.airport_code ?? "");
  const airportRoutes = useMemo(
    () => rates.filter((rate) => rate.airport_code === airportCode),
    [airportCode, rates],
  );
  const [rateId, setRateId] = useState(airportRoutes[0]?.id ?? "");
  const [arrivalAt, setArrivalAt] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [passengerCount, setPassengerCount] = useState("1");
  const [luggageCount, setLuggageCount] = useState("0");
  const [contactPhone, setContactPhone] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [pickup, setPickup] = useState<AirportPickup | null>(null);
  const draftReady = useRef(false);

  useRestoreDraft<AirportDraft>("airport", (draft) => {
    if (draft) {
      setRateId(draft.rateId);
      const route = rates.find((rate) => rate.id === draft.rateId);
      if (route) setAirportCode(route.airport_code);
      setArrivalAt(draft.arrivalAt);
      setFlightNumber(draft.flightNumber);
      setPassengerCount(draft.passengerCount);
      setLuggageCount(draft.luggageCount);
      setContactPhone(draft.contactPhone);
      setCustomerNotes(draft.customerNotes);
      toast.message("We restored your airport pickup. Check it, then press Submit.");
    }
    draftReady.current = true;
  });

  useEffect(() => {
    if (!draftReady.current || pickup) return;
    saveDraft<AirportDraft>("airport", {
      rateId,
      arrivalAt,
      flightNumber,
      passengerCount,
      luggageCount,
      contactPhone,
      customerNotes,
    });
  }, [rateId, arrivalAt, flightNumber, passengerCount, luggageCount, contactPhone, customerNotes, pickup]);

  const minArrivalDateTime = useMemo(
    () => localDateTimeInputString(new Date()),
    [],
  );

  const payment = useMpesaPayment({
    onPaid: () => {
      toast.success("Payment confirmed. Airport pickup requested.");
    },
  });

  // The markup below reads these names. Phase "success" is shown as "paid".
  const paymentState = payment.phase === "success" ? "paid" : payment.phase;
  const paymentMessage =
    payment.phase === "success"
      ? "Payment confirmed. Your request has been sent to our team."
      : payment.message;
  const selectedRate = rates.find((rate) => rate.id === rateId);

  const handleAirportChange = (nextAirport: string) => {
    setAirportCode(nextAirport);
    setRateId(
      rates.find((rate) => rate.airport_code === nextAirport)?.id ?? "",
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedRate) {
      toast.error("Choose an available airport route.");
      return;
    }
    // if absurd passenger or luggage counts, don't even try to submit
    if (
      Number(passengerCount) < 1 ||
      Number(passengerCount) > 10 ||
      Number(luggageCount) < 0 ||
      Number(luggageCount) > 50
    ) {
      toast.error("Passenger or luggage count is out of range.");
      return;
    }
    if (!contactPhone.match(/^07\d{8}$/)) {
      toast.error("Enter a valid M-Pesa phone number (07XX XXX XXX).");
      return;
    }

    const signedIn = await continueOrSignIn(
      "airport",
      { rateId, arrivalAt, flightNumber, passengerCount, luggageCount, contactPhone, customerNotes },
      window.location.pathname,
    );
    if (!signedIn) return;

    payment.reset();
    setPickup(null);

    const request = await runCustomerAction(() =>
      createAirportPickupRequest({
        rateId: selectedRate.id,
        arrivalAt: new Date(arrivalAt).toISOString(),
        flightNumber,
        passengerCount: Number(passengerCount),
        luggageCount: Number(luggageCount),
        contactPhone,
        customerNotes,
      }),
    );
    if (!request) return;
    setPickup(request);

    payment.start({
      pollType: "airport",
      phone: contactPhone,
      watch: {
        table: "airport_pickups",
        id: request.id,
        statusColumn: "payment_status",
        paidValue: "paid",
        failedValue: "failed",
        reasonColumn: "payment_failure_reason",
        receiptColumn: "mpesa_receipt_number",
        amountColumn: "paid_amount",
      },
      initiate: async () => {
        const response = await fetch("/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "initiate",
            kind: "airport",
            id: request.id,
            phone: contactPhone,
          }),
        });
        const result = await response.json();
        return {
          success: Boolean(result.success),
          authorizationUrl:
            typeof result.authorizationUrl === "string"
              ? result.authorizationUrl
              : undefined,
          error: result.error ?? null,
          paymentMayBePending: Boolean(result.paymentMayBePending),
        };
      },
    });
  };

  const isPaymentActive =
    paymentState === "processing" || paymentState === "waiting";

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-neutral-950">
      {/* Background Image + Scrim (everything above the footer) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <AppImage
          src="/hero/car1.webp"
          alt="Vehicle ready for an airport pickup transfer"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-black/85" />
      </div>

      <PaystackPaymentDialog
        canResend={payment.canResend}
        onResend={payment.resend}
        open={payment.phase !== "idle"}
        state={payment.phase === "idle" ? "processing" : payment.phase}
        phone={contactPhone}
        amount={selectedRate?.fare_amount}
        description="airport pickup"
        message={paymentMessage}
        receiptNumber={payment.outcome.receiptNumber}
        canDismiss={payment.slow}
        onClose={payment.reset}
        onRetry={payment.reset}
      />

      {/* Page Header Over Background */}
      <section className="mx-auto max-w-6xl px-4 pb-8 pt-20 text-white sm:px-6 sm:pt-28 lg:px-8">
        <div className="max-w-2xl">
          <BackToHome tone="onDark" className="mb-7" />
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#E6C795]">
            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            Airport Transfers
          </p>
          <h2 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-5xl">
            Scheduled airport pickups &amp; drop-offs.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
            Select your airport and destination, enter your flight and arrival
            time, and pay via M-Pesa STK Push.
          </p>
          <p className="mt-3 text-xs text-white/75">
            Account sign-in is required to submit a pickup request.{" "}
            <Link
              href={`/auth/login?returnUrl=${encodeURIComponent(surfaceUrl("airport"))}`}
              className="font-semibold text-white underline underline-offset-4 hover:text-[#E6C795]"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>

      {rates.length === 0 ? (
        <div className="mx-auto max-w-2xl px-4 pb-20 sm:px-6 lg:px-8">
          <Card className="rounded-2xl border-border/80 bg-card/95 p-8 text-center shadow-2xl backdrop-blur-md">
            <Plane
              className="mx-auto mb-3 h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="font-display text-2xl font-semibold text-foreground">
              Airport routes are being updated
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Configured airport fares are currently unavailable. Check back
              shortly or browse available fleet vehicles.
            </p>
            <Button asChild className="mt-6 rounded-xl">
              <Link href={surfaceUrl("cars")}>Browse fleet</Link>
            </Button>
          </Card>
        </div>
      ) : (
        <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 sm:px-6 lg:grid-cols-[1fr_0.72fr] lg:items-start lg:px-8">
          <Card className="rounded-2xl border-border/80 bg-card/95 p-5 shadow-2xl backdrop-blur-md sm:p-7">
            <div className="mb-5">
              <BookingStepper step="details" />
            </div>
            <form
              onSubmit={handleSubmit}
              className="space-y-5"
              aria-busy={isPaymentActive}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="airport">Airport</Label>
                  <select
                    id="airport"
                    value={airportCode}
                    onChange={(event) =>
                      handleAirportChange(event.target.value)
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    required
                  >
                    {[
                      ...new Map(
                        rates.map((rate) => [rate.airport_code, rate]),
                      ).values(),
                    ].map((rate) => (
                      <option key={rate.airport_code} value={rate.airport_code}>
                        {rate.airport_name} ({rate.airport_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="destination">Destination</Label>
                  <select
                    id="destination"
                    value={rateId}
                    onChange={(event) => setRateId(event.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    required
                  >
                    {airportRoutes.map((rate) => (
                      <option key={rate.id} value={rate.id}>
                        {rate.destination}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="arrivalAt">Arrival date &amp; time</Label>
                  <Input
                    id="arrivalAt"
                    type="datetime-local"
                    min={minArrivalDateTime}
                    value={arrivalAt}
                    onChange={(event) => setArrivalAt(event.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="flightNumber">Flight number</Label>
                  <Input
                    id="flightNumber"
                    value={flightNumber}
                    onChange={(event) => setFlightNumber(event.target.value)}
                    placeholder="e.g. KQ 100"
                    maxLength={20}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="passengers">Passengers</Label>
                  <Input
                    id="passengers"
                    type="number"
                    min={1}
                    max={30}
                    value={passengerCount}
                    onChange={(event) => setPassengerCount(event.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="luggage">Luggage pieces</Label>
                  <Input
                    id="luggage"
                    type="number"
                    min={0}
                    max={50}
                    value={luggageCount}
                    onChange={(event) => setLuggageCount(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contactPhone">M-Pesa / contact phone</Label>
                <Input
                  id="contactPhone"
                  type="tel"
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                  placeholder="07XX XXX XXX"
                  autoComplete="tel"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="customerNotes">
                  Pickup notes{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </Label>
                <textarea
                  id="customerNotes"
                  value={customerNotes}
                  onChange={(event) => setCustomerNotes(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Terminal meeting point, child seat, or extra instructions"
                />
              </div>

              <Button
                type="submit"
                className="h-11 w-full rounded-xl font-semibold"
                disabled={
                  !selectedRate || isPaymentActive || paymentState === "paid"
                }
                aria-busy={isPaymentActive}
              >
                {isPaymentActive ? (
                  <Loader2
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Smartphone className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                {paymentState === "processing"
                  ? "Preparing M-Pesa prompt…"
                  : paymentState === "waiting"
                    ? "Waiting for M-Pesa confirmation…"
                    : paymentState === "paid"
                      ? "Pickup confirmed"
                      : "Request pickup & pay"}
              </Button>

              {paymentState === "failed" && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full rounded-xl"
                  onClick={() => {
                    payment.reset();
                    setPickup(null);
                  }}
                >
                  Start a new request
                </Button>
              )}
            </form>
          </Card>

          <aside className="lg:sticky lg:top-24">
            <Card className="rounded-2xl border-border/80 bg-card/95 p-6 shadow-xl backdrop-blur-md">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Transfer Summary
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold text-foreground">
                {selectedRate?.airport_name ?? "Select an airport"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedRate?.destination ?? "Select a destination"}
              </p>

              <div className="my-5 border-t border-border/70" />

              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-muted-foreground">
                  Route fare
                </span>
                <span className="text-2xl font-bold text-foreground">
                  {selectedRate ? (
                    <>
                      <span className="mr-1">KSh</span>
                      <AnimatedNumber value={selectedRate.fare_amount} />
                    </>
                  ) : (
                    "—"
                  )}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Fixed route fare verified before initiating the M-Pesa STK Push
                request to your phone.
              </p>

              {paymentState !== "idle" && paymentMessage && (
                <div
                  className={`mt-5 flex items-start gap-2.5 rounded-xl border p-3 text-sm ${
                    paymentState === "paid"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : paymentState === "failed"
                        ? "border-destructive/30 bg-destructive/10 text-destructive"
                        : "border-border bg-muted/50 text-foreground"
                  }`}
                  role={paymentState === "failed" ? "alert" : "status"}
                  aria-live={paymentState === "failed" ? "assertive" : "polite"}
                >
                  {paymentState === "paid" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : paymentState === "failed" ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{paymentMessage}</span>
                </div>
              )}

              {paymentState === "paid" && payment.outcome.receiptNumber && (
                <p className="mt-3 text-xs text-muted-foreground">
                  M-Pesa receipt:{" "}
                  <strong className="font-mono text-foreground">
                    {payment.outcome.receiptNumber}
                  </strong>
                </p>
              )}

              {paymentState === "paid" && (
                <div className="mt-3 space-y-2.5">
                  <p className="text-xs text-muted-foreground">
                    Reference:{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {pickup?.id.slice(0, 8).toUpperCase()}
                    </span>{" "}
                    · Status: requested
                  </p>
                  <Button
                    asChild
                    variant="outline"
                    className="w-full rounded-xl"
                  >
                    <Link href="/dashboard">Track this pickup</Link>
                  </Button>
                </div>
              )}

              {paymentState === "failed" && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Check your M-Pesa messages before retrying if funds were
                  deducted. Need assistance?{" "}
                  <a
                    href={`tel:+${SUPPORT_NUMBER}`}
                    className="font-medium text-foreground underline underline-offset-4"
                  >
                    Call support
                  </a>
                </p>
              )}
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
