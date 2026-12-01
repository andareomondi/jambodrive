"use client";

import { useMemo, useState } from "react";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { createTourRequest } from "@/lib/actions/tours";
import type { Tour } from "@/types";
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  CheckCircle,
  Compass,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";

const CATEGORIES = [
  "All journeys",
  "Safari",
  "Day trip",
  "Nature",
  "Coast",
] as const;

function TourCard({
  tour,
  onEnquire,
}: {
  tour: Tour;
  onEnquire: (tour: Tour) => void;
}) {
  const palette = tour.color_palette;

  return (
    <article
      className="group flex h-full flex-col overflow-hidden rounded-[26px] border bg-card shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
      style={{ borderColor: `${palette[0]}55` }}
    >
      <div className="relative h-56 overflow-hidden">
        <AppImage
          src={tour.image_url}
          alt={tour.image_alt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition duration-700 group-hover:scale-105"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${palette[0]}22 0%, transparent 35%, ${palette[0]}CC 100%)`,
          }}
        />
        <div className="absolute left-4 top-4 flex items-center gap-2">
          <span
            className="rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white shadow-sm backdrop-blur-md"
            style={{ backgroundColor: `${palette[0]}E8` }}
          >
            {tour.category}
          </span>
          {tour.is_featured && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-black/20 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
              <Sparkles className="h-3 w-3" />
              Guest favourite
            </span>
          )}
        </div>
        <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3 text-white">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90">
            <MapPin className="h-3.5 w-3.5" />
            {tour.location}
          </span>
          <span className="rounded-full border border-white/20 bg-black/20 px-3 py-1 text-[11px] font-semibold backdrop-blur-md">
            {tour.duration}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <span
            className="h-1 w-8 rounded-full"
            style={{ backgroundColor: palette[0] }}
          />
          <span
            className="text-[10px] font-bold uppercase tracking-[0.18em]"
            style={{ color: palette[0] }}
          >
            {tour.mood}
          </span>
        </div>
        <h2 className="font-display text-[1.7rem] font-semibold leading-tight tracking-tight text-foreground">
          {tour.title}
        </h2>
        <p className="mt-3 min-h-[4.5rem] text-sm leading-6 text-muted-foreground">
          {tour.description}
        </p>

        <ul className="mt-5 grid gap-2 border-t border-border/70 pt-4">
          {tour.highlights.map((highlight) => (
            <li
              key={highlight}
              className="flex items-center gap-2 text-xs font-medium text-foreground/80"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: palette[0] }}
              />
              {highlight}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <div
            className="flex items-center gap-1.5"
            aria-label={`Colour inspiration: ${tour.mood}`}
          >
            {palette.map((color) => (
              <span
                key={color}
                aria-hidden="true"
                className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: color }}
              />
            ))}
            <span className="ml-1 text-[10px] font-medium text-muted-foreground">
              trip palette
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 rounded-full px-4 font-bold text-accent-foreground"
            style={{ backgroundColor: palette[0] }}
            onClick={() => onEnquire(tour)}
          >
            Request a tour
            <ArrowRight className="h-4 w-4" />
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

function localDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function ToursClient({ tours }: { tours: Tour[] }) {
  const [activeCategory, setActiveCategory] =
    useState<(typeof CATEGORIES)[number]>("All journeys");
  const [search, setSearch] = useState("");
  const [selectedTour, setSelectedTour] = useState<Tour | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [requestResult, setRequestResult] = useState<{
    id: string;
    emailSent: boolean;
  } | null>(null);
  const firstAvailableDate = new Date();
  firstAvailableDate.setDate(firstAvailableDate.getDate() + 1);
  const earliestDate = localDateString(firstAvailableDate);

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
  const openRequest = (tour: Tour) => {
    setForm(INITIAL_FORM);
    setRequestResult(null);
    setSelectedTour(tour);
  };
  const submitRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTour || submitting) return;
    setSubmitting(true);
    try {
      const result = await createTourRequest({
        tourId: selectedTour.id,
        ...form,
        groupSize: Number(form.groupSize),
      });
      setRequestResult(result);
      if (result.emailSent) {
        toast.success("Your tour request has been received.");
      } else {
        toast.error(
          "Your request was saved, but the confirmation email could not be sent. Please contact our team.",
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not submit your tour request.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <section className="relative isolate min-h-[480px] overflow-hidden bg-[#25342c] sm:min-h-[540px]">
        {featuredTour ? (
          <AppImage
            src={featuredTour.image_url}
            alt={featuredTour.image_alt}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-r from-[#17231f]/90 via-[#17231f]/60 to-[#17231f]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#17231f]/50 via-transparent to-[#17231f]/10" />

        <div className="relative mx-auto flex min-h-[480px] max-w-7xl items-center px-4 py-16 sm:min-h-[540px] sm:px-6 lg:px-8">
          <div className="max-w-3xl text-white">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-white/90 backdrop-blur-md">
              <Compass className="h-4 w-4 text-[#D4AA71]" />
              Curated Kenya experiences
            </span>
            <h1 className="font-display text-5xl font-medium leading-[0.98] tracking-[-0.045em] sm:text-7xl">
              Find your
              <br />
              kind of <span className="italic text-[#E6C795]">wild.</span>
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-7 text-white/80 sm:text-lg sm:leading-8">
              From first-light game drives to slow days by the sea, discover
              Kenya journeys shaped around your dates, pace and people.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                asChild
                className="h-12 rounded-full bg-[#D4AA71] px-6 font-bold text-[#29271F] hover:bg-[#E1BD89]"
              >
                <a href="#journeys">
                  Explore the journeys
                  <ArrowDown className="h-4 w-4" />
                </a>
              </Button>
              <button
                type="button"
                onClick={() => featuredTour && openRequest(featuredTour)}
                disabled={!featuredTour}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 disabled:opacity-50"
              >
                <MessageCircle className="h-4 w-4" />
                Request a trip
              </button>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-white/75">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#E6C795]" />
                Kenya, beyond Nairobi
              </span>
              <span className="inline-flex items-center gap-2">
                <Users className="h-4 w-4 text-[#E6C795]" />
                Flexible for your group
              </span>
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#E6C795]" />
                Personalised itineraries
              </span>
            </div>
          </div>
        </div>
      </section>

      <section
        id="journeys"
        className="scroll-mt-24 border-b border-border/70 bg-secondary/25 py-14 sm:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-accent">
                The journey is yours
              </p>
              <h2 className="font-display text-4xl font-medium tracking-[-0.04em] text-foreground sm:text-5xl">
                A little inspiration goes a long way.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                Browse a few ways to see the country. Every trip can be
                adjusted to suit your timing, interests and travel style.
              </p>
            </div>
            <div className="relative w-full lg:max-w-xs">
              <label htmlFor="tour-search" className="sr-only">
                Search tours by destination or experience
              </label>
              <Search
                aria-hidden="true"
                className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="tour-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search a place or experience"
                className="h-12 w-full rounded-full border border-border bg-card pl-11 pr-4 text-sm text-foreground shadow-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>
          </div>

          <div
            className="mb-8 flex gap-2 overflow-x-auto pb-2"
            aria-label="Filter tours by type"
          >
            {CATEGORIES.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveCategory(category)}
                  className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-accent/50 hover:text-foreground"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div
            className="mb-5 flex items-center justify-between text-xs text-muted-foreground"
            aria-live="polite"
          >
            <span>
              Showing{" "}
              <strong className="font-bold text-foreground">
                {filteredTours.length}
              </strong>{" "}
              {filteredTours.length === 1 ? "journey" : "journeys"}
            </span>
            <span className="hidden sm:inline">
              Every itinerary is confirmed with you before booking
            </span>
          </div>

          {filteredTours.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredTours.map((tour) => (
                <TourCard key={tour.id} tour={tour} onEnquire={openRequest} />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent">
                <Search className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-2xl font-semibold text-foreground">
                {tours.length === 0 ? "Tours are being updated" : "No journeys found"}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {tours.length === 0
                  ? "Our team is preparing the next journeys. Please check back soon."
                  : "Try another destination or clear your filters to see every experience."}
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-5 rounded-full"
                onClick={() => {
                  setActiveCategory("All journeys");
                  setSearch("");
                }}
              >
                Clear filters
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 overflow-hidden rounded-[30px] border border-border bg-card p-6 shadow-sm sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-accent">
              <MessageCircle className="h-4 w-4" />
              A good trip starts with a conversation
            </span>
            <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              Have a place in mind? Let&apos;s make a plan.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Tell us when you&apos;re travelling and what you&apos;d love to
              see. We&apos;ll help you shape the route and share a quote before
              anything is confirmed.
            </p>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Routes, park access, activities and any applicable fees depend
              on your dates and final itinerary. Photos are illustrative.
            </p>
          </div>
          <Button
            type="button"
            disabled={!featuredTour}
            onClick={() => featuredTour && openRequest(featuredTour)}
            className="h-12 rounded-full bg-accent px-6 font-bold text-accent-foreground hover:bg-accent/90"
          >
            Plan a trip
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </section>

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
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] max-h-[90vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl sm:p-8">
            <Dialog.Close
              disabled={submitting}
              className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              aria-label="Close tour request"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
            {requestResult ? (
              <div className="py-5 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                  <CheckCircle className="h-9 w-9" />
                </span>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-accent">
                  Request received
                </p>
                <Dialog.Title className="mt-2 font-display text-3xl font-semibold text-foreground">
                  Your journey starts here.
                </Dialog.Title>
                <Dialog.Description className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  Our team will be in touch to align the itinerary and remaining
                  details. No booking or payment has been made yet.
                </Dialog.Description>
                <div className="mt-5 rounded-2xl bg-muted/50 p-4 text-sm">
                  <p className="text-muted-foreground">Request reference</p>
                  <p className="mt-1 font-mono font-semibold text-foreground">
                    {requestResult.id.slice(0, 8).toUpperCase()}
                  </p>
                </div>
                <p className="mt-4 text-xs leading-5 text-muted-foreground">
                  {requestResult.emailSent
                    ? "A confirmation email is on its way."
                    : "Your request is saved. Please contact our team if you do not receive a confirmation email."}
                </p>
                <Button
                  type="button"
                  className="mt-6 rounded-full"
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
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-accent">
                  Tour request
                </p>
                <Dialog.Title className="pr-10 font-display text-3xl font-semibold text-foreground">
                  {selectedTour?.title}
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-sm leading-6 text-muted-foreground">
                  Tell us the basics. Our team will contact you to align the
                  itinerary and final details before payment.
                </Dialog.Description>

                <form onSubmit={submitRequest} className="mt-6 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="tour-contact-name">Your name</Label>
                      <Input
                        id="tour-contact-name"
                        autoComplete="name"
                        maxLength={120}
                        value={form.contactName}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, contactName: event.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tour-contact-email">Email address</Label>
                      <Input
                        id="tour-contact-email"
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        value={form.contactEmail}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, contactEmail: event.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tour-contact-phone">Phone number</Label>
                      <Input
                        id="tour-contact-phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={20}
                        value={form.contactPhone}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, contactPhone: event.target.value }))
                        }
                        placeholder="07XX XXX XXX"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tour-travel-date">Preferred travel date</Label>
                      <div className="relative">
                        <CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="tour-travel-date"
                          type="date"
                          min={earliestDate}
                          value={form.travelDate}
                          onChange={(event) =>
                            setForm((current) => ({ ...current, travelDate: event.target.value }))
                          }
                          className="pl-10"
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tour-group-size">Group size</Label>
                      <Input
                        id="tour-group-size"
                        type="number"
                        min={1}
                        max={30}
                        step={1}
                        value={form.groupSize}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, groupSize: event.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="tour-customer-notes">
                        What would make this trip special? (optional)
                      </Label>
                      <textarea
                        id="tour-customer-notes"
                        rows={3}
                        maxLength={1500}
                        value={form.customerNotes}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, customerNotes: event.target.value }))
                        }
                        placeholder="Interests, accessibility needs, extra stops, or anything else we should know"
                        className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
                    This is a request only. No price, itinerary or booking is
                    confirmed until you agree the final details with our team.
                  </div>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="h-12 w-full rounded-full bg-accent font-bold text-accent-foreground hover:bg-accent/90"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <MessageCircle className="h-4 w-4" />
                    )}
                    {submitting ? "Sending request…" : "Send tour request"}
                  </Button>
                </form>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}
