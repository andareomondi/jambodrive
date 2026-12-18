"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { createTourRequest } from "@/lib/actions/tours";
import { runCustomerAction } from "@/lib/actions/run-customer-action";
import { clearDraft, continueOrSignIn, saveDraft, useRestoreDraft } from "@/lib/booking/draft";
import { BookingStepper } from "@/components/booking/booking-stepper";
import type { Tour } from "@/types";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Search,
  Users,
  X,
} from "lucide-react";
import { BackToHome } from "@/components/layout/back-to-home";

const CATEGORIES = [
  "All journeys",
  "Safari",
  "Day trip",
  "Nature",
  "Coast",
] as const;

function localDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function TourCard({
  tour,
  onEnquire,
}: {
  tour: Tour;
  onEnquire: (tour: Tour) => void;
}) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xs transition-all duration-300 hover:border-foreground/25 hover:shadow-xl">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
        <AppImage
          src={tour.image_url}
          alt={tour.image_alt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
        />

        <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
          <span className="rounded-md bg-background/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-foreground shadow-sm">
            {tour.category}
          </span>
          {tour.is_featured && (
            <span className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-foreground shadow-sm">
              Popular
            </span>
          )}
        </div>

        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-xs font-medium text-white">
          <span className="inline-flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-white/80" />
            <span className="truncate">{tour.location}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-black/50 px-2 py-0.5 text-[11px] backdrop-blur-xs">
            <Clock className="h-3 w-3 text-white/80" />
            {tour.duration}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        {tour.mood && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
            {tour.mood}
          </p>
        )}

        <h2 className="mt-1 font-display text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
          {tour.title}
        </h2>

        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {tour.description}
        </p>

        {tour.highlights.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-t border-border/60 pt-4">
            {tour.highlights.slice(0, 4).map((highlight) => (
              <li
                key={highlight}
                className="flex items-start gap-2 text-xs text-foreground/85"
              >
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                <span>{highlight}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-5">
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between rounded-xl border-border/90 font-semibold transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"
            onClick={() => onEnquire(tour)}
          >
            <span>Request itinerary &amp; quote</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Button>
        </div>
      </div>
    </article>
  );
}

const INITIAL_FORM = {
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  travelDate: "",
  groupSize: "2",
  customerNotes: "",
};

export function ToursClient({ tours }: { tours: Tour[] }) {
  const [activeCategory, setActiveCategory] =
    useState<(typeof CATEGORIES)[number]>("All journeys");
  const [search, setSearch] = useState("");
  const [selectedTour, setSelectedTour] = useState<Tour | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const draftReady = useRef(false);

  useRestoreDraft<{ tourId: string | null; form: typeof INITIAL_FORM }>("tour", (draft) => {
    if (draft) {
      const tour = tours.find((item) => item.id === draft.tourId) ?? null;
      setForm({ ...INITIAL_FORM, ...draft.form });
      if (tour) setSelectedTour(tour);
      toast.message("We restored your tour request. Check it, then press Send request.");
    }
    draftReady.current = true;
  });

  const [requestResult, setRequestResult] = useState<{
    id: string;

    emailSent: boolean;
  } | null>(null);

  useEffect(() => {
    if (draftReady.current && !requestResult) {
      saveDraft("tour", { tourId: selectedTour?.id ?? null, form });
    }
  }, [selectedTour, form, requestResult]);

  const earliestDate = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return localDateString(tomorrow);
  }, []);

  const filteredTours = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return tours.filter((tour) => {
      const matchesCategory =
        activeCategory === "All journeys" || tour.category === activeCategory;
      const matchesSearch =
        !query ||
        [
          tour.title,
          tour.location,
          tour.category,
          tour.description,
          ...tour.highlights,
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search, tours]);

  const featuredTour = tours.find((tour) => tour.is_featured) ?? tours[0];
  const bgImage = featuredTour?.image_url ?? "/tours/maasai-mara.jpg";
  const bgAlt = featuredTour?.image_alt ?? "Kenya landscape and safari scenery";

  const openRequest = (tour: Tour) => {
    setForm(INITIAL_FORM);
    setRequestResult(null);
    setSelectedTour(tour);
  };

  const submitRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTour || submitting) return;
    const signedIn = await continueOrSignIn("tour", { tourId: selectedTour.id, form }, window.location.pathname);
    if (!signedIn) return;
    setSubmitting(true);
    try {
      const request = await runCustomerAction(() =>
        createTourRequest({
          tourId: selectedTour.id,
          ...form,
          groupSize: Number(form.groupSize),
        }),
      );
      if (!request) return;
      clearDraft("tour");
      setRequestResult(request);
      if (request.emailSent) {
        toast.success(
          "Tour request received. Check your email for confirmation.",
        );
      } else {
        toast.error(
          "Your request was saved, but the confirmation email failed. Please reach out to our team.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-neutral-950">
      {/* Background Image + Scrim (everything above the footer) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <AppImage
          src={bgImage}
          alt={bgAlt}
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-black/85" />
      </div>

      {/* Header Content Over Background */}
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-24 text-white sm:px-6 sm:pt-28 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <BackToHome tone="onDark" className="mb-7" />

            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E6C795]">
              Private Tours &amp; Excursions · Kenya
            </p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-[1.05] tracking-tight sm:text-6xl">
              Tailored safaris, day trips &amp; coastal escapes.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80">
              Explore curated routes across Kenya with dedicated vehicles,
              experienced drivers, and itineraries built around your dates.
            </p>

            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-5 text-xs text-white/75 sm:max-w-lg">
              <div>
                <dt className="font-semibold text-white">Private vehicles</dt>
                <dd className="mt-0.5">4x4 cruisers &amp; tour vans</dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Flexible dates</dt>
                <dd className="mt-0.5">Departures on your schedule</dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Custom quotes</dt>
                <dd className="mt-0.5">Tailored to group &amp; lodge tier</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="lg"
              disabled={!featuredTour}
              onClick={() => featuredTour && openRequest(featuredTour)}
              className="rounded-xl bg-[#D4AA71] px-6 font-semibold text-[#1F1D17] hover:bg-[#E1BD89]"
            >
              Request custom trip
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Catalog & Custom Quote Content Over Background */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/15 bg-background/95 p-5 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex flex-col gap-4 border-b border-border/70 pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Curated Journeys
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Select an itinerary to request availability and a tailored
                quote.
              </p>
            </div>

            <div className="relative w-full lg:w-80">
              <label htmlFor="tour-search" className="sr-only">
                Search tours by destination or activity
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="tour-search"
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search destination or activity…"
                className="h-10 rounded-xl pl-10 pr-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
              role="group"
              aria-label="Filter tours by category"
            >
              {CATEGORIES.map((category) => {
                const isActive = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveCategory(category)}
                    className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-muted-foreground" aria-live="polite">
              {filteredTours.length}{" "}
              {filteredTours.length === 1 ? "itinerary" : "itineraries"}
            </p>
          </div>

          {filteredTours.length > 0 ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTours.map((tour) => (
                <TourCard key={tour.id} tour={tour} onEnquire={openRequest} />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-14 text-center">
              <Search className="mx-auto h-6 w-6 text-muted-foreground" />
              <h3 className="mt-3 font-display text-xl font-semibold text-foreground">
                {tours.length === 0
                  ? "Itineraries are being updated"
                  : "No matching itineraries"}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                {tours.length === 0
                  ? "We are updating our seasonal routes. Contact our team directly for custom trip planning."
                  : "Try clearing your search or switching categories to view all available routes."}
              </p>
              {tours.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-5 rounded-lg"
                  onClick={() => {
                    setActiveCategory("All journeys");
                    setSearch("");
                  }}
                >
                  Reset filters
                </Button>
              )}
            </div>
          )}

          <div className="mt-10 flex flex-col justify-between gap-6 rounded-2xl border border-border bg-muted/35 p-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                Bespoke Planning
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-medium tracking-tight text-foreground">
                Planning a multi-park safari or group transfer?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Share your dates, preferred parks, and group size. We&apos;ll
                put together a vehicle, route, and itemized quote with no
                upfront commitment. Park conservation fees, lodges, and
                activities depend on final dates.
              </p>
            </div>
            <Button
              type="button"
              size="lg"
              disabled={!featuredTour}
              onClick={() => featuredTour && openRequest(featuredTour)}
              className="shrink-0 rounded-xl px-6 font-semibold"
            >
              Request custom quote
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Request Dialog */}
      <Dialog.Root
        open={selectedTour !== null}
        onOpenChange={(open) => {
          if (!open && !submitting) {
            setSelectedTour(null);
            setRequestResult(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-6 shadow-2xl sm:p-7">
            <Dialog.Close
              disabled={submitting}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>

            {requestResult ? (
              <div className="py-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <Dialog.Title className="mt-4 font-display text-2xl font-semibold text-foreground">
                  Request received
                </Dialog.Title>
                <Dialog.Description className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Our team will review your dates and send a tailored itinerary
                  and quote shortly. No payment has been charged.
                </Dialog.Description>

                <div className="mt-5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
                  <span className="text-xs text-muted-foreground">
                    Reference ID:{" "}
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {requestResult.id.slice(0, 8).toUpperCase()}
                  </span>
                </div>

                <p className="mt-3 text-xs text-muted-foreground">
                  {requestResult.emailSent
                    ? "A copy of this request has been emailed to you."
                    : "Your request is logged. Contact our team if you do not see an email shortly."}
                </p>

                <Button
                  type="button"
                  className="mt-6 w-full rounded-xl"
                  onClick={() => {
                    setSelectedTour(null);
                    setRequestResult(null);
                  }}
                >
                  Done
                </Button>
              </div>
            ) : (
              <>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    Itinerary Enquiry
                  </p>
                  <Dialog.Title className="mt-1 pr-8 font-display text-2xl font-semibold text-foreground">
                    {selectedTour?.title}
                  </Dialog.Title>
                  {selectedTour && (
                    <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{selectedTour.location}</span>
                      <span>·</span>
                      <span>{selectedTour.duration}</span>
                    </p>
                  )}
                </div>

                <div className="mt-5">
                  <BookingStepper step="details" />
                </div>
                <form onSubmit={submitRequest} className="mt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="tour-contact-name">Full name</Label>
                      <Input
                        id="tour-contact-name"
                        autoComplete="name"
                        maxLength={120}
                        placeholder="Jane Doe"
                        value={form.contactName}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            contactName: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="tour-contact-email">Email</Label>
                      <Input
                        id="tour-contact-email"
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        placeholder="jane@example.com"
                        value={form.contactEmail}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            contactEmail: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="tour-contact-phone">
                        Phone / WhatsApp
                      </Label>
                      <Input
                        id="tour-contact-phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={20}
                        placeholder="+254 7XX XXX XXX"
                        value={form.contactPhone}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            contactPhone: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="tour-travel-date">Preferred date</Label>
                      <div className="relative">
                        <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="tour-travel-date"
                          type="date"
                          min={earliestDate}
                          value={form.travelDate}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              travelDate: event.target.value,
                            }))
                          }
                          className="pl-9"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="tour-group-size">Travellers</Label>
                      <div className="relative">
                        <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="tour-group-size"
                          type="number"
                          min={1}
                          max={30}
                          step={1}
                          value={form.groupSize}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              groupSize: event.target.value,
                            }))
                          }
                          className="pl-9"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="tour-customer-notes">
                        Trip notes{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </Label>
                      <textarea
                        id="tour-customer-notes"
                        rows={3}
                        maxLength={1500}
                        value={form.customerNotes}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            customerNotes: event.target.value,
                          }))
                        }
                        placeholder="Pickup location, preferred accommodation level, or extra stops"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    No payment is required now. We&apos;ll confirm availability,
                    route details, and pricing with you first.
                  </p>

                  <Button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full rounded-xl font-semibold"
                  >
                    {submitting && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {submitting ? "Sending enquiry…" : "Send tour enquiry"}
                  </Button>
                </form>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
