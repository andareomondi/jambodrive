"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, ChevronDown, Download, Loader2, Phone, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { surfaceUrl } from "@/lib/routing/surfaces";
import type { AirportPickup, Booking, WeddingEventRequest } from "@/types";
import type { CustomerTourRequest } from "@/lib/services/tours";
import {
  AIRPORT_DESCRIPTIONS,
  AIRPORT_LABELS,
  AIRPORT_STYLES,
  BOOKING_DESCRIPTIONS,
  BOOKING_LABELS,
  BOOKING_STYLES,
  SUPPORT_HREF,
  TOUR_LABELS,
  TOUR_PAYMENT_LABELS,
  TOUR_STYLES,
  WEDDING_DESCRIPTIONS,
  WEDDING_LABELS,
  WEDDING_STYLES,
  airportAction,
  bookingAction,
  formatDate,
  formatDateTime,
  formatKsh,
  shortRef,
  tourAction,
  weddingAction,
  type RecordAction,
} from "@/components/dashboard/dashboard-config";

const EASE = [0.22, 1, 0.36, 1] as const;

const bodyVariants = { hidden: {}, show: { transition: { staggerChildren: 0.035 } } };
const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE } },
};
const cardVariants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE } },
};

const headCell = "px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground whitespace-nowrap";
const bodyCell = "px-4 py-4 align-middle text-sm";

/** Stops a click on an action from also toggling the row. */
const stopRowToggle = (event: React.MouseEvent) => event.stopPropagation();

function StatusBadge({ label, className, live }: { label: string; className: string; live?: boolean }) {
  return (
    <Badge className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs ${className}`}>
      {live && (
        <span className="relative flex h-1.5 w-1.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {label}
    </Badge>
  );
}

function SupportLink() {
  return (
    <a
      href={SUPPORT_HREF}
      onClick={stopRowToggle}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Phone className="h-3.5 w-3.5" />
      Call support
    </a>
  );
}

/** The one action a record needs, rendered the same way on every service table. */
export function RecordActionButton({
  action,
  onPay,
  paying,
}: {
  action: RecordAction;
  onPay: () => void;
  paying?: boolean;
}) {
  if (action === "pay" || action === "retry") {
    const retry = action === "retry";
    return (
      <Button
        size="sm"
        variant={retry ? "outline" : "default"}
        className="min-h-9 rounded-xl"
        disabled={paying}
        onClick={(event) => {
          stopRowToggle(event);
          onPay();
        }}
      >
        {paying ? (
          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
        ) : retry ? (
          <RotateCcw className="mr-1.5 h-4 w-4" />
        ) : (
          <Banknote className="mr-1.5 h-4 w-4" />
        )}
        {retry ? "Retry payment" : "Pay now"}
      </Button>
    );
  }
  if (action === "waiting") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground" role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Waiting for M-Pesa
      </span>
    );
  }
  if (action === "support") return <SupportLink />;
  if (action === "request-again") {
    return (
      <Button asChild size="sm" variant="outline" className="min-h-9 rounded-xl">
        <Link href={surfaceUrl("airport")} onClick={stopRowToggle}>
          Request another pickup
        </Link>
      </Button>
    );
  }
  return null;
}

function Toggle({ open, label, onToggle }: { open: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`${open ? "Hide" : "Show"} details for ${label}`}
      onClick={(event) => {
        stopRowToggle(event);
        onToggle();
      }}
      className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <motion.span
        className="inline-flex"
        animate={{ rotate: open ? 180 : 0 }}
        transition={{ duration: 0.22, ease: EASE }}
      >
        <ChevronDown className="h-4 w-4" />
      </motion.span>
    </button>
  );
}

/** A table row that expands in place to show the details behind the summary. Desktop only (md+). */
function ExpandableRow({
  label,
  colSpan,
  summary,
  details,
}: {
  label: string;
  colSpan: number;
  summary: ReactNode;
  details: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Fragment>
      <motion.tr
        variants={rowVariants}
        onClick={() => setOpen((value) => !value)}
        className={`cursor-pointer border-t border-border transition-colors hover:bg-muted/40 ${open ? "bg-muted/30" : ""}`}
      >
        <td className="w-10 px-2 py-4">
          <Toggle open={open} label={label} onToggle={() => setOpen((value) => !value)} />
        </td>
        {summary}
      </motion.tr>
      <AnimatePresence initial={false}>
        {open && (
          <motion.tr
            key="details"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-muted/20"
          >
            <td colSpan={colSpan} className="p-0">
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: "auto" }}
                exit={{ height: 0 }}
                transition={{ duration: 0.26, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="grid gap-4 px-6 py-5 text-sm sm:grid-cols-2">{details}</div>
              </motion.div>
            </td>
          </motion.tr>
        )}
      </AnimatePresence>
    </Fragment>
  );
}

function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 break-words text-foreground">{children}</div>
    </div>
  );
}

/** Shared frame: a scrolling table with staggered rows. Hidden below md — RecordCard takes over there. */
function ServiceTable({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[720px] border-collapse">
        <thead className="bg-muted/30">
          <tr>
            <th className="w-10" aria-label="Expand" />
            {head.map((label) => (
              <th key={label} className={headCell}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <motion.tbody variants={bodyVariants} initial="hidden" animate="show">
          {children}
        </motion.tbody>
      </table>
    </div>
  );
}

/** One field shown on a record card, label above value, below md. */
export interface CardField {
  label: string;
  value: ReactNode;
  /** Spans both columns of the card's field grid — for a long value such as a route or address. */
  wide?: boolean;
}

/**
 * The small-screen equivalent of a table row: a self-contained card with the
 * same summary fields, status and actions as the desktop row, plus its own
 * expand toggle for the same details. Used below md; ServiceTable is used at
 * md and above. Keeping both means no information is lost to a cramped,
 * horizontally-scrolling table on a phone.
 */
function RecordCard({
  title,
  subtitle,
  badge,
  fields,
  actions,
  details,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  badge: ReactNode;
  fields: CardField[];
  actions: ReactNode;
  details?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <motion.div
      variants={cardVariants}
      className="rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-foreground">{title}</p>
          {subtitle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {badge}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
        {fields.map((field) => (
          <div key={field.label} className={`min-w-0 ${field.wide ? "col-span-2" : ""}`}>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{field.label}</dt>
            <dd className="mt-0.5 break-words text-foreground">{field.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>

      {details && (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="mt-3 flex min-h-9 items-center gap-1 text-xs font-semibold text-accent"
          >
            {open ? "Hide details" : "Show details"}
            <motion.span
              className="inline-flex"
              animate={{ rotate: open ? 180 : 0 }}
              transition={{ duration: 0.22, ease: EASE }}
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="grid gap-3 border-t border-border pt-3 text-sm">{details}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </motion.div>
  );
}

/** Shared frame for the mobile card list. Hidden at md and above — ServiceTable takes over there. */
function CardList({ children }: { children: ReactNode }) {
  return (
    <motion.div variants={bodyVariants} initial="hidden" animate="show" className="space-y-3 md:hidden">
      {children}
    </motion.div>
  );
}

// ── Car hire ──────────────────────────────────────────────────────────────────

export function CarHireTable({
  bookings,
  paying,
  onPay,
  onManage,
  onDetails,
}: {
  bookings: Booking[];
  paying: string | null;
  onPay: (booking: Booking) => void;
  onManage: (booking: Booking) => void;
  onDetails: (booking: Booking) => void;
}) {
  const head = ["Vehicle", "Dates", "Pickup", "Total", "Status", "Actions"];
  return (
    <>
      <ServiceTable head={head}>
        {bookings.map((booking) => {
          const status = booking.status ?? "pending";
          const action = bookingAction(booking);
          const name = booking.cars?.name ?? "Vehicle";
          return (
            <ExpandableRow
              key={booking.id}
              label={name}
              colSpan={head.length + 1}
              summary={
                <>
                  <td className={bodyCell}>
                    <p className="font-semibold text-foreground">{name}</p>
                    <p className="text-xs text-muted-foreground">Ref {shortRef(booking.id)}</p>
                  </td>
                  <td className={`${bodyCell} whitespace-nowrap text-foreground`}>
                    {formatDate(booking.pickup_date)} → {formatDate(booking.return_date)}
                  </td>
                  <td className={`${bodyCell} max-w-[14rem] truncate text-muted-foreground`}>{booking.pickup_location}</td>
                  <td className={`${bodyCell} whitespace-nowrap font-semibold text-foreground`}>
                    {formatKsh(booking.total_price)}
                  </td>
                  <td className={bodyCell}>
                    <StatusBadge
                      label={BOOKING_LABELS[status] ?? status}
                      className={BOOKING_STYLES[status] ?? ""}
                      live={action === "waiting"}
                    />
                  </td>
                  <td className={bodyCell} onClick={stopRowToggle}>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <RecordActionButton action={action} paying={paying === booking.id} onPay={() => onPay(booking)} />
                      {(status === "pending" || status === "confirmed") && (
                        <Button size="sm" variant="secondary" className="rounded-xl" onClick={() => onManage(booking)}>
                          Manage
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="rounded-xl" onClick={() => onDetails(booking)}>
                        Receipt
                      </Button>
                    </div>
                  </td>
                </>
              }
              details={
                <>
                  <DetailItem label="Return location">{booking.return_location}</DetailItem>
                  <DetailItem label="Booking reference">{booking.id}</DetailItem>
                  <DetailItem label="Status">
                    <p className="text-muted-foreground">{BOOKING_DESCRIPTIONS[status]}</p>
                    {booking.payment_failure_reason && (
                      <p className="mt-2 text-xs text-destructive" role="status">
                        {booking.payment_failure_reason}
                      </p>
                    )}
                  </DetailItem>
                  <DetailItem label="Payment">
                    {booking.mpesa_receipt_number
                      ? `Paid · receipt ${booking.mpesa_receipt_number}`
                      : booking.mpesa_phone
                        ? `Prompt to ${booking.mpesa_phone}`
                        : "No payment received yet"}
                  </DetailItem>
                  <DetailItem label="Car">
                    <Link href={surfaceUrl("cars", `/${booking.car_id}`)} onClick={stopRowToggle} className="font-medium text-accent underline-offset-4 hover:underline">
                      View car
                    </Link>
                  </DetailItem>
                </>
              }
            />
          );
        })}
      </ServiceTable>

      <CardList>
        {bookings.map((booking) => {
          const status = booking.status ?? "pending";
          const action = bookingAction(booking);
          const name = booking.cars?.name ?? "Vehicle";
          return (
            <RecordCard
              key={booking.id}
              title={name}
              subtitle={`Ref ${shortRef(booking.id)}`}
              badge={
                <StatusBadge
                  label={BOOKING_LABELS[status] ?? status}
                  className={BOOKING_STYLES[status] ?? ""}
                  live={action === "waiting"}
                />
              }
              fields={[
                { label: "Dates", value: `${formatDate(booking.pickup_date)} → ${formatDate(booking.return_date)}`, wide: true },
                { label: "Pickup", value: booking.pickup_location },
                { label: "Total", value: <span className="font-semibold">{formatKsh(booking.total_price)}</span> },
              ]}
              actions={
                <>
                  <RecordActionButton action={action} paying={paying === booking.id} onPay={() => onPay(booking)} />
                  {(status === "pending" || status === "confirmed") && (
                    <Button size="sm" variant="secondary" className="min-h-9 rounded-xl" onClick={() => onManage(booking)}>
                      Manage
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="min-h-9 rounded-xl" onClick={() => onDetails(booking)}>
                    Receipt
                  </Button>
                </>
              }
              details={
                <>
                  <DetailItem label="Return location">{booking.return_location}</DetailItem>
                  <DetailItem label="Booking reference">{booking.id}</DetailItem>
                  <DetailItem label="Status">
                    <p className="text-muted-foreground">{BOOKING_DESCRIPTIONS[status]}</p>
                    {booking.payment_failure_reason && (
                      <p className="mt-2 text-xs text-destructive" role="status">
                        {booking.payment_failure_reason}
                      </p>
                    )}
                  </DetailItem>
                  <DetailItem label="Payment">
                    {booking.mpesa_receipt_number
                      ? `Paid · receipt ${booking.mpesa_receipt_number}`
                      : booking.mpesa_phone
                        ? `Prompt to ${booking.mpesa_phone}`
                        : "No payment received yet"}
                  </DetailItem>
                  <DetailItem label="Car">
                    <Link href={surfaceUrl("cars", `/${booking.car_id}`)} className="font-medium text-accent underline-offset-4 hover:underline">
                      View car
                    </Link>
                  </DetailItem>
                </>
              }
            />
          );
        })}
      </CardList>
    </>
  );
}

// ── Airport transfers ─────────────────────────────────────────────────────────

export function AirportTable({
  pickups,
  paying,
  onPay,
}: {
  pickups: AirportPickup[];
  paying: string | null;
  onPay: (pickup: AirportPickup) => void;
}) {
  const head = ["Route", "Arrival", "Flight", "Passengers", "Fare", "Status", "Actions"];
  return (
    <>
      <ServiceTable head={head}>
        {pickups.map((pickup) => {
          const action = airportAction(pickup);
          return (
            <ExpandableRow
              key={pickup.id}
              label={`${pickup.airport_name} to ${pickup.destination}`}
              colSpan={head.length + 1}
              summary={
                <>
                  <td className={`${bodyCell} max-w-[16rem]`}>
                    <p className="truncate font-semibold text-foreground">
                      {pickup.airport_name} → {pickup.destination}
                    </p>
                    <p className="text-xs text-muted-foreground">Ref {shortRef(pickup.id)}</p>
                  </td>
                  <td className={`${bodyCell} whitespace-nowrap text-foreground`}>{formatDateTime(pickup.arrival_at)}</td>
                  <td className={`${bodyCell} text-muted-foreground`}>{pickup.flight_number}</td>
                  <td className={`${bodyCell} text-muted-foreground`}>{pickup.passenger_count}</td>
                  <td className={`${bodyCell} whitespace-nowrap font-semibold text-foreground`}>
                    {formatKsh(pickup.fare_amount)}
                    {pickup.payment_status === "paid" && (
                      <span className="ml-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">Paid</span>
                    )}
                  </td>
                  <td className={bodyCell}>
                    <StatusBadge label={AIRPORT_LABELS[pickup.status]} className={AIRPORT_STYLES[pickup.status]} live={action === "waiting"} />
                  </td>
                  <td className={bodyCell} onClick={stopRowToggle}>
                    <div className="flex justify-end">
                      <RecordActionButton action={action} paying={paying === pickup.id} onPay={() => onPay(pickup)} />
                    </div>
                  </td>
                </>
              }
              details={
                <>
                  <DetailItem label="Status">
                    <p className="text-muted-foreground" role="status">
                      {AIRPORT_DESCRIPTIONS[pickup.status]}
                    </p>
                  </DetailItem>
                  <DetailItem label="Reference">{pickup.id}</DetailItem>
                  <DetailItem label="Payment">
                    {pickup.mpesa_receipt_number ? `Paid · receipt ${pickup.mpesa_receipt_number}` : "Not paid yet"}
                  </DetailItem>
                  {pickup.payment_failure_reason && (
                    <DetailItem label="Note">
                      <span className="text-xs text-destructive">{pickup.payment_failure_reason}</span>
                    </DetailItem>
                  )}
                </>
              }
            />
          );
        })}
      </ServiceTable>

      <CardList>
        {pickups.map((pickup) => {
          const action = airportAction(pickup);
          return (
            <RecordCard
              key={pickup.id}
              title={`${pickup.airport_name} → ${pickup.destination}`}
              subtitle={`Ref ${shortRef(pickup.id)}`}
              badge={<StatusBadge label={AIRPORT_LABELS[pickup.status]} className={AIRPORT_STYLES[pickup.status]} live={action === "waiting"} />}
              fields={[
                { label: "Arrival", value: formatDateTime(pickup.arrival_at), wide: true },
                { label: "Flight", value: pickup.flight_number || "—" },
                { label: "Passengers", value: pickup.passenger_count },
                {
                  label: "Fare",
                  value: (
                    <span className="font-semibold">
                      {formatKsh(pickup.fare_amount)}
                      {pickup.payment_status === "paid" && (
                        <span className="ml-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">Paid</span>
                      )}
                    </span>
                  ),
                },
              ]}
              actions={<RecordActionButton action={action} paying={paying === pickup.id} onPay={() => onPay(pickup)} />}
              details={
                <>
                  <DetailItem label="Status">
                    <p className="text-muted-foreground" role="status">
                      {AIRPORT_DESCRIPTIONS[pickup.status]}
                    </p>
                  </DetailItem>
                  <DetailItem label="Reference">{pickup.id}</DetailItem>
                  <DetailItem label="Payment">
                    {pickup.mpesa_receipt_number ? `Paid · receipt ${pickup.mpesa_receipt_number}` : "Not paid yet"}
                  </DetailItem>
                  {pickup.payment_failure_reason && (
                    <DetailItem label="Note">
                      <span className="text-xs text-destructive">{pickup.payment_failure_reason}</span>
                    </DetailItem>
                  )}
                </>
              }
            />
          );
        })}
      </CardList>
    </>
  );
}

// ── Wedding transport ─────────────────────────────────────────────────────────

export function WeddingTable({
  requests,
  paying,
  downloadingId,
  onPay,
  onAgreement,
}: {
  requests: WeddingEventRequest[];
  paying: string | null;
  downloadingId: string | null;
  onPay: (request: WeddingEventRequest) => void;
  onAgreement: (request: WeddingEventRequest) => void;
}) {
  const head = ["Event date", "Budget", "Vehicles", "Quote", "Status", "Actions"];

  const agreementButton = (request: WeddingEventRequest, action: RecordAction) =>
    action === "agreement" && (
      <Button
        size="sm"
        variant="outline"
        className="min-h-9 rounded-xl"
        disabled={downloadingId === request.id}
        onClick={(event) => {
          stopRowToggle(event);
          onAgreement(request);
        }}
      >
        {downloadingId === request.id ? (
          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
        ) : (
          <Download className="mr-1.5 h-4 w-4" />
        )}
        Agreement PDF
      </Button>
    );

  return (
    <>
      <ServiceTable head={head}>
        {requests.map((request) => {
          const action = weddingAction(request);
          const dateLabel = formatDate(request.event_date);
          return (
            <ExpandableRow
              key={request.id}
              label={`wedding on ${dateLabel}`}
              colSpan={head.length + 1}
              summary={
                <>
                  <td className={`${bodyCell} whitespace-nowrap`}>
                    <p className="font-semibold text-foreground">{dateLabel}</p>
                    <p className="text-xs text-muted-foreground">Ref {shortRef(request.id)}</p>
                  </td>
                  <td className={`${bodyCell} whitespace-nowrap text-muted-foreground`}>
                    {formatKsh(request.budget_min)} – {formatKsh(request.budget_max)}
                  </td>
                  <td className={`${bodyCell} text-muted-foreground`}>
                    {request.car_count} · {request.preferred_car_types.join(", ")}
                  </td>
                  <td className={`${bodyCell} whitespace-nowrap font-semibold text-foreground`}>
                    {request.quote_amount ? formatKsh(request.quote_amount) : "Awaiting quote"}
                  </td>
                  <td className={bodyCell}>
                    <StatusBadge label={WEDDING_LABELS[request.status]} className={WEDDING_STYLES[request.status]} live={action === "waiting"} />
                  </td>
                  <td className={bodyCell} onClick={stopRowToggle}>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <RecordActionButton action={action} paying={paying === request.id} onPay={() => onPay(request)} />
                      {agreementButton(request, action)}
                    </div>
                  </td>
                </>
              }
              details={
                <>
                  <DetailItem label="Status">
                    <p className="text-muted-foreground" role="status">
                      {WEDDING_DESCRIPTIONS[request.status]}
                    </p>
                  </DetailItem>
                  <DetailItem label="Colour scheme">{request.color_scheme}</DetailItem>
                  {request.venue && <DetailItem label="Venue / route">{request.venue}</DetailItem>}
                  {request.quote_notes && (
                    <DetailItem label="Quote notes">
                      <span className="whitespace-pre-wrap text-muted-foreground">{request.quote_notes}</span>
                    </DetailItem>
                  )}
                  <DetailItem label="Payment">
                    {request.payment_status === "paid"
                      ? `Received${request.mpesa_receipt_number ? ` · receipt ${request.mpesa_receipt_number}` : ""}`
                      : request.payment_status === "pending"
                        ? `Prompt sent${request.mpesa_phone ? ` to ${request.mpesa_phone}` : ""}`
                        : `Attempt ${request.payment_attempts ?? 0} of 3`}
                  </DetailItem>
                  {request.payment_failure_reason && (
                    <DetailItem label="Note">
                      <span className="text-xs text-destructive">{request.payment_failure_reason}</span>
                    </DetailItem>
                  )}
                </>
              }
            />
          );
        })}
      </ServiceTable>

      <CardList>
        {requests.map((request) => {
          const action = weddingAction(request);
          const dateLabel = formatDate(request.event_date);
          return (
            <RecordCard
              key={request.id}
              title={`Wedding on ${dateLabel}`}
              subtitle={`Ref ${shortRef(request.id)}`}
              badge={<StatusBadge label={WEDDING_LABELS[request.status]} className={WEDDING_STYLES[request.status]} live={action === "waiting"} />}
              fields={[
                { label: "Budget", value: `${formatKsh(request.budget_min)} – ${formatKsh(request.budget_max)}`, wide: true },
                { label: "Vehicles", value: `${request.car_count} · ${request.preferred_car_types.join(", ")}`, wide: true },
                {
                  label: "Quote",
                  value: (
                    <span className="font-semibold">
                      {request.quote_amount ? formatKsh(request.quote_amount) : "Awaiting quote"}
                    </span>
                  ),
                  wide: true,
                },
              ]}
              actions={
                <>
                  <RecordActionButton action={action} paying={paying === request.id} onPay={() => onPay(request)} />
                  {agreementButton(request, action)}
                </>
              }
              details={
                <>
                  <DetailItem label="Status">
                    <p className="text-muted-foreground" role="status">
                      {WEDDING_DESCRIPTIONS[request.status]}
                    </p>
                  </DetailItem>
                  <DetailItem label="Colour scheme">{request.color_scheme}</DetailItem>
                  {request.venue && <DetailItem label="Venue / route">{request.venue}</DetailItem>}
                  {request.quote_notes && (
                    <DetailItem label="Quote notes">
                      <span className="whitespace-pre-wrap text-muted-foreground">{request.quote_notes}</span>
                    </DetailItem>
                  )}
                  <DetailItem label="Payment">
                    {request.payment_status === "paid"
                      ? `Received${request.mpesa_receipt_number ? ` · receipt ${request.mpesa_receipt_number}` : ""}`
                      : request.payment_status === "pending"
                        ? `Prompt sent${request.mpesa_phone ? ` to ${request.mpesa_phone}` : ""}`
                        : `Attempt ${request.payment_attempts ?? 0} of 3`}
                  </DetailItem>
                  {request.payment_failure_reason && (
                    <DetailItem label="Note">
                      <span className="text-xs text-destructive">{request.payment_failure_reason}</span>
                    </DetailItem>
                  )}
                </>
              }
            />
          );
        })}
      </CardList>
    </>
  );
}

// ── Tours ─────────────────────────────────────────────────────────────────────

export function ToursTable({ requests }: { requests: CustomerTourRequest[] }) {
  const head = ["Tour", "Travel date", "Group", "Amount", "Status", "Actions"];

  const tourActionNode = (action: RecordAction) =>
    action === "waiting" ? (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground" role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Approve the M-Pesa prompt
      </span>
    ) : action === "support" ? (
      <SupportLink />
    ) : (
      <span className="text-xs text-muted-foreground">No action needed</span>
    );

  return (
    <>
      <ServiceTable head={head}>
        {requests.map((request) => {
          const action = tourAction(request);
          const status = request.status;
          return (
            <ExpandableRow
              key={request.id}
              label={request.tour_title}
              colSpan={head.length + 1}
              summary={
                <>
                  <td className={bodyCell}>
                    <p className="font-semibold text-foreground">{request.tour_title}</p>
                    <p className="text-xs text-muted-foreground">Ref {shortRef(request.id)}</p>
                  </td>
                  <td className={`${bodyCell} whitespace-nowrap text-foreground`}>{formatDate(request.travel_date)}</td>
                  <td className={`${bodyCell} text-muted-foreground`}>
                    {request.group_size} {request.group_size === 1 ? "guest" : "guests"}
                  </td>
                  <td className={`${bodyCell} whitespace-nowrap font-semibold text-foreground`}>
                    {request.final_amount ? formatKsh(request.final_amount) : "To be confirmed"}
                  </td>
                  <td className={bodyCell}>
                    <StatusBadge label={TOUR_LABELS[status] ?? status} className={TOUR_STYLES[status] ?? ""} live={action === "waiting"} />
                  </td>
                  <td className={bodyCell} onClick={stopRowToggle}>
                    <div className="flex justify-end">{tourActionNode(action)}</div>
                  </td>
                </>
              }
              details={
                <>
                  <DetailItem label="Payment">
                    {TOUR_PAYMENT_LABELS[request.payment_status]}
                    {request.mpesa_receipt_number ? ` · receipt ${request.mpesa_receipt_number}` : ""}
                  </DetailItem>
                  <DetailItem label="Contact">{request.contact_name}</DetailItem>
                  {request.itinerary_details && (
                    <DetailItem label="Itinerary">
                      <span className="whitespace-pre-wrap text-muted-foreground">{request.itinerary_details}</span>
                    </DetailItem>
                  )}
                  {request.customer_notes && (
                    <DetailItem label="Your notes">
                      <span className="whitespace-pre-wrap text-muted-foreground">{request.customer_notes}</span>
                    </DetailItem>
                  )}
                  {request.payment_failure_reason && (
                    <DetailItem label="Note">
                      <span className="text-xs text-destructive">{request.payment_failure_reason}</span>
                    </DetailItem>
                  )}
                  <DetailItem label="Requested">{formatDateTime(request.created_at)}</DetailItem>
                </>
              }
            />
          );
        })}
      </ServiceTable>

      <CardList>
        {requests.map((request) => {
          const action = tourAction(request);
          const status = request.status;
          return (
            <RecordCard
              key={request.id}
              title={request.tour_title}
              subtitle={`Ref ${shortRef(request.id)}`}
              badge={<StatusBadge label={TOUR_LABELS[status] ?? status} className={TOUR_STYLES[status] ?? ""} live={action === "waiting"} />}
              fields={[
                { label: "Travel date", value: formatDate(request.travel_date) },
                { label: "Group", value: `${request.group_size} ${request.group_size === 1 ? "guest" : "guests"}` },
                {
                  label: "Amount",
                  value: (
                    <span className="font-semibold">
                      {request.final_amount ? formatKsh(request.final_amount) : "To be confirmed"}
                    </span>
                  ),
                  wide: true,
                },
              ]}
              actions={tourActionNode(action)}
              details={
                <>
                  <DetailItem label="Payment">
                    {TOUR_PAYMENT_LABELS[request.payment_status]}
                    {request.mpesa_receipt_number ? ` · receipt ${request.mpesa_receipt_number}` : ""}
                  </DetailItem>
                  <DetailItem label="Contact">{request.contact_name}</DetailItem>
                  {request.itinerary_details && (
                    <DetailItem label="Itinerary">
                      <span className="whitespace-pre-wrap text-muted-foreground">{request.itinerary_details}</span>
                    </DetailItem>
                  )}
                  {request.customer_notes && (
                    <DetailItem label="Your notes">
                      <span className="whitespace-pre-wrap text-muted-foreground">{request.customer_notes}</span>
                    </DetailItem>
                  )}
                  {request.payment_failure_reason && (
                    <DetailItem label="Note">
                      <span className="text-xs text-destructive">{request.payment_failure_reason}</span>
                    </DetailItem>
                  )}
                  <DetailItem label="Requested">{formatDateTime(request.created_at)}</DetailItem>
                </>
              }
            />
          );
        })}
      </CardList>
    </>
  );
}
