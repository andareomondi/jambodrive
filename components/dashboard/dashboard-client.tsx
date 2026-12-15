"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  Car as CarIcon,
  Compass,
  Edit,
  Heart,
  Plane,
  Plus,
  User,
  AlertCircle,
} from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DepositFundsModal } from "@/components/modals/deposit-funds-modal";
import { ManageBookingModal } from "@/components/modals/manage-booking-modal";
import { BookingSummaryModal } from "@/components/modals/booking-summary-modal";
import { EditProfileModal } from "@/components/modals/edit-profile-modal";
import { PaystackPaymentDialog } from "@/components/booking/paystack-payment-dialog";
import { PayConfirmModal } from "@/components/dashboard/pay-confirm-modal";
import {
  AirportTable,
  CarHireTable,
  ToursTable,
  WeddingTable,
} from "@/components/dashboard/service-tables";
import {
  SERVICE_KEYS,
  airportAction,
  bookingAction,
  needsAttention,
  tourAction,
  weddingAction,
  type ServiceKey,
} from "@/components/dashboard/dashboard-config";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { createClient } from "@/lib/supabase/client";
import { downloadWeddingAgreement } from "@/lib/reports/generate-wedding-agreement";
import { useMpesaPayment, type MpesaWatch, type MpesaOutcome } from "@/hooks/use-mpesa-payment";
import type { CustomerTourRequest } from "@/lib/services/tours";
import type {
  AirportPickup,
  Booking,
  Profile,
  WeddingEventRequest,
} from "@/types";

interface DashboardClientProps {
  profile: Profile;
  bookings: Booking[];
  airportPickups: AirportPickup[];
  weddingEventRequests: WeddingEventRequest[];
  weddingEventLoadError?: string;
  tourRequests: CustomerTourRequest[];
  tourLoadError?: string;
}

/** Everything the single payment engine needs to pay one record. */
interface PayTarget {
  service: Exclude<ServiceKey, "tours">;
  kind: "booking" | "airport" | "wedding";
  id: string;
  amount: number;
  label: string;
  description: string;
  /** "initiate" sends the first prompt. "resend" retries a payment that already failed. */
  mode: "initiate" | "resend";
  defaultPhone: string;
}

interface ApiPaymentResult {
  success?: boolean;
  checkoutRequestId?: string;
  paymentMayBePending?: boolean;
  state?: "sent" | "paid" | "open" | "failed";
  error?: string;
  authorizationUrl?: string;
}

const SERVICE_META: Record<ServiceKey, { label: string; empty: string; body: string; cta: string; href: string }> = {
  car: {
    label: "Car hire",
    empty: "No car bookings yet",
    body: "Browse our fleet and reserve a car for your next trip.",
    cta: "Browse cars",
    href: surfaceUrl("cars"),
  },
  airport: {
    label: "Airport transfers",
    empty: "No airport pickups yet",
    body: "Your transfer requests and live status updates will appear here.",
    cta: "Book an airport pickup",
    href: surfaceUrl("airport"),
  },
  wedding: {
    label: "Wedding transport",
    empty: "Planning wedding transport?",
    body: "Share your date, budget and vehicle ideas. Track your enquiry and pay the quote here.",
    cta: "Plan wedding transport",
    href: surfaceUrl("weddings"),
  },
  tours: {
    label: "Tours",
    empty: "No tour requests yet",
    body: "Request a tour and follow its progress here, including the payment prompt.",
    cta: "Explore tours",
    href: surfaceUrl("tours"),
  },
};

const SERVICE_ICON = { car: CarIcon, airport: Plane, wedding: Heart, tours: Compass };

/** Realtime watch configuration for each payment kind. Matches what the payment engine writes. */
function watchFor(target: PayTarget): MpesaWatch {
  const shared = {
    id: target.id,
    reasonColumn: "payment_failure_reason",
    receiptColumn: "mpesa_receipt_number",
    amountColumn: "paid_amount",
  };
  if (target.kind === "booking") {
    return { ...shared, table: "bookings", statusColumn: "status", paidValue: "confirmed", failedValue: "failed" };
  }
  if (target.kind === "airport") {
    return { ...shared, table: "airport_pickups", statusColumn: "payment_status", paidValue: "paid", failedValue: "failed" };
  }
  return { ...shared, table: "wedding_event_requests", statusColumn: "payment_status", paidValue: "paid", failedValue: "failed" };
}

function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const controls = animate(0, value, {
      duration: reduce ? 0 : 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (current) => {
        node.textContent = Math.round(current).toString();
      },
    });
    return () => controls.stop();
  }, [value, reduce]);
  return <span ref={ref}>{value}</span>;
}

export function DashboardClient({
  profile,
  bookings: initialBookings,
  airportPickups: initialAirportPickups,
  weddingEventRequests: initialWeddingEventRequests,
  weddingEventLoadError,
  tourRequests: initialTourRequests,
  tourLoadError,
}: DashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduce = useReducedMotion();

  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [airportPickups, setAirportPickups] = useState<AirportPickup[]>(initialAirportPickups);
  const [weddingEventRequests, setWeddingEventRequests] = useState<WeddingEventRequest[]>(initialWeddingEventRequests);
  const [tourRequests, setTourRequests] = useState<CustomerTourRequest[]>(initialTourRequests);
  const [currentProfile, setCurrentProfile] = useState<Profile>(profile);

  const requestedService = searchParams.get("service");
  const [service, setService] = useState<ServiceKey>(
    SERVICE_KEYS.includes(requestedService as ServiceKey) ? (requestedService as ServiceKey) : "car",
  );

  // The Paystack hosted checkout redirects back here with ?payment=... once the
  // callback route has verified and recorded the result. Nothing else shows
  // that outcome to the customer, so it is surfaced once, here, as a toast.
  useEffect(() => {
    const outcome = searchParams.get("payment");
    if (!outcome) return;

    if (outcome === "success") {
      toast.success("Payment confirmed. Thank you!");
    } else {
      const reason = searchParams.get("reason");
      const message =
        reason === "missing_reference" || reason === "unrecognized"
          ? "We could not identify that payment. If money left your account, contact support with your M-Pesa message."
          : reason === "not_successful"
            ? "Paystack reported that this payment did not go through. You can try again below."
            : "We could not confirm that payment. If money left your account, contact support before retrying.";
      toast.error(message, { duration: 7000 });
    }

    // Drop payment/reason from the URL so a refresh or re-share of the link
    // never replays the same toast.
    const params = new URLSearchParams(searchParams.toString());
    params.delete("payment");
    params.delete("reason");
    const query = params.toString();
    router.replace(`/dashboard${query ? `?${query}` : ""}`, { scroll: false });
    // Only ever meant to run once, against the params this page loaded with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<PayTarget | null>(null);
  const [activePay, setActivePay] = useState<{ target: PayTarget; phone: string } | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [agreementLoadingId, setAgreementLoadingId] = useState<string | null>(null);
  const payment = useMpesaPayment();

  // Keep local state in step with fresh server data after router.refresh().
  useEffect(() => setBookings(initialBookings), [initialBookings]);
  useEffect(() => setAirportPickups(initialAirportPickups), [initialAirportPickups]);
  useEffect(() => setWeddingEventRequests(initialWeddingEventRequests), [initialWeddingEventRequests]);
  useEffect(() => setTourRequests(initialTourRequests), [initialTourRequests]);

  // Realtime for the records the customer can see directly. Tour requests are
  // admin-driven and not exposed to realtime, so they refresh when the tab returns.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`customer_dashboard_${profile.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "bookings", filter: `profile_id=eq.${profile.id}` },
        (payload) => {
          const updated = payload.new as Booking;
          setBookings((current) => current.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "airport_pickups", filter: `customer_id=eq.${profile.id}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setAirportPickups((current) => current.filter((p) => p.id !== payload.old.id));
            return;
          }
          const updated = payload.new as AirportPickup;
          setAirportPickups((current) => {
            const exists = current.some((p) => p.id === updated.id);
            return exists
              ? current.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
              : [updated, ...current];
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wedding_event_requests", filter: `customer_id=eq.${profile.id}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setWeddingEventRequests((current) => current.filter((r) => r.id !== payload.old.id));
            return;
          }
          const updated = payload.new as WeddingEventRequest;
          setWeddingEventRequests((current) => {
            const exists = current.some((r) => r.id === updated.id);
            return exists
              ? current.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
              : [updated, ...current];
          });
        },
      )
      .subscribe();

    return () => {
      void channel.unsubscribe();
    };
  }, [profile.id]);

  // Refresh server data when the customer returns to the tab (at most every 30 seconds).
  useEffect(() => {
    let lastRefresh = Date.now();
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastRefresh > 30_000) {
        lastRefresh = Date.now();
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  const selectService = (next: ServiceKey) => {
    setService(next);
    router.replace(`?service=${next}`, { scroll: false });
  };

  // ── Record patches, applied as payment results arrive ──────────────────────
  const patchBooking = (id: string, changes: Partial<Booking>) =>
    setBookings((current) => current.map((b) => (b.id === id ? { ...b, ...changes } : b)));
  const patchAirport = (id: string, changes: Partial<AirportPickup>) =>
    setAirportPickups((current) => current.map((p) => (p.id === id ? { ...p, ...changes } : p)));
  const patchWedding = (id: string, changes: Partial<WeddingEventRequest>) =>
    setWeddingEventRequests((current) => current.map((r) => (r.id === id ? { ...r, ...changes } : r)));

  const applyStarted = (target: PayTarget, phone: string, checkoutId: string | null) => {
    const reset = { payment_failure_reason: null, checkout_request_id: checkoutId, mpesa_phone: phone };
    if (target.kind === "booking") patchBooking(target.id, { ...reset, status: "pending" });
    if (target.kind === "airport") patchAirport(target.id, { ...reset, status: "pending_payment", payment_status: "pending" });
    if (target.kind === "wedding") patchWedding(target.id, { ...reset, payment_status: "pending" });
  };

  const applyPaid = (target: PayTarget, outcome: MpesaOutcome) => {
    const receipt = outcome.receiptNumber ?? null;
    if (target.kind === "booking") {
      patchBooking(target.id, { status: "confirmed", mpesa_receipt_number: receipt, paid_amount: outcome.amount, payment_failure_reason: null });
    }
    if (target.kind === "airport") {
      patchAirport(target.id, { status: "requested", payment_status: "paid", mpesa_receipt_number: receipt, paid_amount: outcome.amount, payment_failure_reason: null });
    }
    if (target.kind === "wedding") {
      patchWedding(target.id, { status: "confirmed", payment_status: "paid", mpesa_receipt_number: receipt, paid_amount: outcome.amount, payment_failure_reason: null });
    }
  };

  const applyFailed = (target: PayTarget, reason: string) => {
    if (target.kind === "booking") patchBooking(target.id, { status: "failed", payment_failure_reason: reason });
    if (target.kind === "airport") patchAirport(target.id, { status: "payment_failed", payment_status: "failed", payment_failure_reason: reason });
    if (target.kind === "wedding") patchWedding(target.id, { payment_status: "failed", payment_failure_reason: reason });
  };

  /** Starts the M-Pesa flow for one record. The engine handles the prompt, realtime and polling. */
  const runPayment = (target: PayTarget, phone: string) => {
    setActivePay({ target, phone });
    payment.start({
      pollType: target.kind,
      phone,
      watch: watchFor(target),
      initiate: async () => {
        setPayingId(target.id);
        try {
          const response = await fetch("/api/payments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: target.mode, kind: target.kind, id: target.id, phone }),
          });
          const result = (await response.json()) as ApiPaymentResult;
          const resend = target.mode === "resend";
          const accepted = resend ? result.state === "sent" || result.state === "paid" : Boolean(result.success);
          const uncertain = resend ? result.state === "open" : Boolean(result.paymentMayBePending);
          if (accepted || uncertain) applyStarted(target, phone, result.checkoutRequestId ?? null);
          return {
            success: accepted,
            authorizationUrl: typeof result.authorizationUrl === "string" ? result.authorizationUrl : undefined,
            error: result.error ?? null,
            paymentMayBePending: uncertain,
          };
        } catch (error) {
          return { success: false, error: error instanceof Error ? error.message : "Could not start the payment." };
        } finally {
          setPayingId(null);
        }
      },
      onPaid: (outcome) => {
        applyPaid(target, outcome);
        toast.success(`Payment received for ${target.label}.`);
      },
      onFailed: (outcome) => applyFailed(target, outcome.reason ?? "The payment did not complete."),
    });
  };

  const openPayment = (target: PayTarget) => {
    setConfirmTarget(target);
    setConfirmOpen(true);
  };

  const closePaymentDialog = () => {
    payment.reset();
    setActivePay(null);
  };

  const downloadAgreement = async (request: WeddingEventRequest) => {
    setAgreementLoadingId(request.id);
    try {
      await downloadWeddingAgreement(request);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download agreement.");
    } finally {
      setAgreementLoadingId(null);
    }
  };

  const phoneFallback = currentProfile.phone ?? "";

  const bookingTarget = (booking: Booking): PayTarget => ({
    service: "car",
    kind: "booking",
    id: booking.id,
    amount: Number(booking.total_price),
    label: booking.cars?.name ?? "your car rental",
    description: "car rental",
    mode: booking.status === "failed" ? "resend" : "initiate",
    defaultPhone: booking.mpesa_phone ?? phoneFallback,
  });

  const airportTarget = (pickup: AirportPickup): PayTarget => ({
    service: "airport",
    kind: "airport",
    id: pickup.id,
    amount: Number(pickup.fare_amount),
    label: `${pickup.airport_name} transfer`,
    description: "airport transfer",
    mode: pickup.status === "payment_failed" || pickup.payment_status === "failed" ? "resend" : "initiate",
    defaultPhone: pickup.mpesa_phone ?? phoneFallback,
  });

  const weddingTarget = (request: WeddingEventRequest): PayTarget => ({
    service: "wedding",
    kind: "wedding",
    id: request.id,
    amount: Number(request.quote_amount ?? 0),
    label: "your wedding transport quote",
    description: "wedding transport quote",
    mode: request.payment_status === "failed" ? "resend" : "initiate",
    defaultPhone: request.mpesa_phone ?? phoneFallback,
  });

  const firstName = currentProfile.full_name?.split(" ")[0] ?? "there";
  const totalBookings = currentProfile.total_bookings ?? bookings.length;

  const counts: Record<ServiceKey, number> = {
    car: bookings.length,
    airport: airportPickups.length,
    wedding: weddingEventRequests.length,
    tours: tourRequests.length,
  };
  const attention: Record<ServiceKey, number> = useMemo(
    () => ({
      car: bookings.filter((b) => needsAttention(bookingAction(b))).length,
      airport: airportPickups.filter((p) => needsAttention(airportAction(p))).length,
      wedding: weddingEventRequests.filter((r) => needsAttention(weddingAction(r))).length,
      tours: tourRequests.filter((r) => needsAttention(tourAction(r))).length,
    }),
    [bookings, airportPickups, weddingEventRequests, tourRequests],
  );

  const tabRefs = useRef<Partial<Record<ServiceKey, HTMLButtonElement | null>>>({});
  const onTabKeyDown = (event: React.KeyboardEvent) => {
    const index = SERVICE_KEYS.indexOf(service);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % SERVICE_KEYS.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + SERVICE_KEYS.length) % SERVICE_KEYS.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = SERVICE_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const next = SERVICE_KEYS[nextIndex];
    selectService(next);
    tabRefs.current[next]?.focus();
  };

  const meta = SERVICE_META[service];
  const hasRecords = counts[service] > 0;
  const loadError = service === "wedding" ? weddingEventLoadError : service === "tours" ? tourLoadError : undefined;

  return (
    <div className="min-h-screen bg-background">
      <PaystackPaymentDialog
        canResend={payment.canResend}
        onResend={payment.resend}
        open={payment.phase !== "idle"}
        state={payment.phase === "idle" ? "processing" : payment.phase}
        phone={activePay?.phone}
        amount={activePay?.target.amount}
        description={activePay?.target.description ?? "payment"}
        message={payment.message}
        receiptNumber={payment.outcome.receiptNumber}
        canDismiss={payment.slow}
        onClose={closePaymentDialog}
        onRetry={closePaymentDialog}
      />

      <PayConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={confirmTarget ? `Pay for ${confirmTarget.label}` : "Pay"}
        description="Confirm the M-Pesa number that should receive the payment prompt."
        amount={confirmTarget?.amount ?? 0}
        defaultPhone={confirmTarget?.defaultPhone ?? ""}
        actionLabel={confirmTarget?.mode === "resend" ? "Send a new prompt" : "Send M-Pesa prompt"}
        onConfirm={(phone) => {
          setConfirmOpen(false);
          if (confirmTarget) runPayment(confirmTarget, phone);
        }}
      />

      <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        {/* ── Page header ── */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center"
        >
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">Welcome back, {firstName}</h1>
            <p className="mt-1 text-sm text-muted-foreground md:text-base">
              Everything you have booked with Cosmara, in one place.
            </p>
          </div>
          {/* Deposit: kept hidden until payment wiring is complete. */}
          <Button
            onClick={() => setDepositModalOpen(true)}
            className="hidden rounded-full bg-accent px-6 text-accent-foreground hover:bg-accent/90"
          >
            <Plus className="mr-2 h-4 w-4" />
            Deposit Funds
          </Button>
        </motion.div>

        <section aria-label="Items needing attention">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">Needs your attention</h2>
            <span className="text-xs text-muted-foreground">
              {SERVICE_KEYS.reduce((total, key) => total + attention[key], 0) === 0
                ? "You are all caught up"
                : `${SERVICE_KEYS.reduce((total, key) => total + attention[key], 0)} open items`}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICE_KEYS.map((key) => {
              const Icon = SERVICE_ICON[key];
              const count = attention[key];
              return (
                <motion.button
                  key={key}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => selectService(key)}
                  className={`flex min-h-16 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                    count > 0
                      ? "border-accent/30 bg-accent/8 hover:border-accent/60"
                      : "border-border bg-card hover:border-border/90"
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${count > 0 ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>
                    {count > 0 ? <AlertCircle className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">{SERVICE_META[key].label}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {count > 0 ? `${count} ${count === 1 ? "action" : "actions"}` : "No action needed"}
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* ── Profile card ── */}
        <Card className="overflow-hidden rounded-2xl border border-border shadow-sm">
          <div className="flex flex-col items-center gap-8 p-6 md:flex-row md:items-start md:p-8">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-transparent ring-2 ring-border">
              {currentProfile.profile_image ? (
                <AppImage
                  src={currentProfile.profile_image}
                  alt={currentProfile.full_name ?? "User avatar"}
                  fill
                  sizes="96px"
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-muted">
                  <User className="h-10 w-10 text-muted-foreground" />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2 text-center md:text-left">
              <h2 className="text-2xl font-bold text-foreground">{currentProfile.full_name ?? "—"}</h2>
              <div className="flex flex-col gap-2 text-sm text-muted-foreground md:flex-row md:gap-6">
                <span>{currentProfile.email ?? "No email"}</span>
                <span>{currentProfile.phone ?? "No phone added"}</span>
              </div>
              <div className="flex justify-center pt-2 md:justify-start">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditProfileOpen(true)}
                  className="rounded-full px-4 text-xs font-medium"
                >
                  <Edit className="mr-1.5 h-3.5 w-3.5" />
                  Edit Profile
                </Button>
              </div>
            </div>

            <div className="flex min-w-[160px] shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-muted/50 p-6 text-center">
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Bookings</p>
              <span className="text-4xl font-bold text-accent">
                <CountUp value={totalBookings} />
              </span>
            </div>
          </div>
        </Card>

        {/* ── Service tabs ── */}
        <section aria-labelledby="services-heading" className="space-y-5">
          <h2 id="services-heading" className="sr-only">
            Your services
          </h2>
          <div
            role="tablist"
            aria-label="Services"
            onKeyDown={onTabKeyDown}
            className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-muted/40 p-1"
          >
            {SERVICE_KEYS.map((key) => {
              const active = key === service;
              const Icon = SERVICE_ICON[key];
              return (
                <button
                  key={key}
                  ref={(node) => {
                    tabRefs.current[key] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${key}`}
                  aria-selected={active}
                  aria-controls="service-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => selectService(key)}
                  className={`relative flex min-w-fit flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="service-tab-pill"
                      className="absolute inset-0 rounded-xl bg-card shadow-sm"
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                    />
                  )}
                  <span className="relative flex items-center gap-2">
                    <Icon className="h-4 w-4" aria-hidden />
                    {SERVICE_META[key].label}
                    <span
                      className={`rounded-full px-1.5 text-xs tabular-nums ${
                        active ? "bg-accent/15 text-accent" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {counts[key]}
                    </span>
                    {attention[key] > 0 && (
                      <span
                        className="relative flex h-2 w-2"
                        aria-label={`${attention[key]} need${attention[key] === 1 ? "s" : ""} payment`}
                      >
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-60" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={service}
              id="service-panel"
              role="tabpanel"
              aria-labelledby={`tab-${service}`}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Card className="overflow-hidden rounded-2xl border-border shadow-sm">
                <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">{meta.label}</h3>
                    <p className="text-sm text-muted-foreground">
                      {counts[service]} {counts[service] === 1 ? "record" : "records"}
                      {attention[service] > 0 ? ` · ${attention[service]} need a payment` : ""}
                    </p>
                  </div>
                  {hasRecords && (
                    <Button asChild variant="outline" size="sm" className="self-start rounded-xl sm:self-auto">
                      <Link href={meta.href}>{meta.cta}</Link>
                    </Button>
                  )}
                </div>

                {loadError ? (
                  <div role="alert" className="p-6 text-sm text-destructive">
                    {loadError} Please refresh the page or try again later.
                  </div>
                ) : hasRecords ? (
                  service === "car" ? (
                    <CarHireTable
                      bookings={bookings}
                      paying={payingId}
                      onPay={(booking) => openPayment(bookingTarget(booking))}
                      onManage={(booking) => {
                        setSelectedBooking(booking);
                        setManageModalOpen(true);
                      }}
                      onDetails={(booking) => {
                        setSelectedBooking(booking);
                        setSummaryModalOpen(true);
                      }}
                    />
                  ) : service === "airport" ? (
                    <AirportTable pickups={airportPickups} paying={payingId} onPay={(pickup) => openPayment(airportTarget(pickup))} />
                  ) : service === "wedding" ? (
                    <WeddingTable
                      requests={weddingEventRequests}
                      paying={payingId}
                      downloadingId={agreementLoadingId}
                      onPay={(request) => openPayment(weddingTarget(request))}
                      onAgreement={(request) => void downloadAgreement(request)}
                    />
                  ) : (
                    <ToursTable requests={tourRequests} />
                  )
                ) : (
                  <div className="flex flex-col items-center p-12 text-center">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      {(() => {
                        const Icon = SERVICE_ICON[service];
                        return <Icon className="h-5 w-5 text-muted-foreground" aria-hidden />;
                      })()}
                    </div>
                    <p className="font-semibold text-foreground">{meta.empty}</p>
                    <p className="mb-6 mt-1 max-w-sm text-sm text-muted-foreground">{meta.body}</p>
                    <Button asChild className="rounded-full bg-accent px-6 text-accent-foreground hover:bg-accent/90">
                      <Link href={meta.href}>{meta.cta}</Link>
                    </Button>
                  </div>
                )}
              </Card>
            </motion.div>
          </AnimatePresence>
        </section>
      </main>

      {/* ── Modals ── */}
      <DepositFundsModal open={depositModalOpen} onOpenChange={setDepositModalOpen} />
      <ManageBookingModal
        open={manageModalOpen}
        onOpenChange={setManageModalOpen}
        booking={selectedBooking}
        onSuccess={(updated) => {
          setBookings((current) => current.map((b) => (b.id === updated.id ? updated : b)));
          if (updated.status === "cancelled") {
            setCurrentProfile((p) => ({ ...p, total_bookings: Math.max(0, (p.total_bookings ?? 1) - 1) }));
          }
        }}
      />
      <BookingSummaryModal open={summaryModalOpen} onOpenChange={setSummaryModalOpen} booking={selectedBooking} />
      <EditProfileModal
        open={editProfileOpen}
        onOpenChange={setEditProfileOpen}
        profile={currentProfile}
        onSuccess={(updated) => setCurrentProfile(updated)}
      />
    </div>
  );
}
