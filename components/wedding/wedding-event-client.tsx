"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AnimatedNumber } from "@/components/motion/animated-number";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Loader2,
  Phone,
  Send,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppImage } from "@/components/ui/app-image";
import { createWeddingEventRequest } from "@/lib/actions/wedding-events";
import { runCustomerAction } from "@/lib/actions/run-customer-action";
import { clearDraft, continueOrSignIn, saveDraft, useRestoreDraft } from "@/lib/booking/draft";
import type { Car } from "@/types";
import { BackToHome } from "@/components/layout/back-to-home";

const CAR_TYPES = [
  "Bridal / Premium",
  "Executive Sedan",
  "Luxury SUV",
  "Classic",
  "Convertible",
  "Guest Vans",
  "Other",
];

const COLOR_SUGGESTIONS = [
  "White & gold",
  "Black & gold",
  "Ivory & champagne",
  "Burgundy & blush",
  "Custom palette",
];

const STEPS = ["Event & Budget", "Fleet & Style", "Contact Details"];

interface WeddingEventClientProps {
  cars: Car[];
}

interface WeddingForm {
  eventDate: string;
  budgetMin: string;
  budgetMax: string;
  carCount: string;
  preferredCarTypes: string[];
  colorScheme: string;
  sampleCarIds: string[];
  venue: string;
  notes: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
}

const INITIAL_FORM: WeddingForm = {
  eventDate: "",
  budgetMin: "",
  budgetMax: "",
  carCount: "1",
  preferredCarTypes: [],
  colorScheme: "",
  sampleCarIds: [],
  venue: "",
  notes: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
};

function localDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatCurrency(value: string) {
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 0
    ? `KSh ${amount.toLocaleString("en-KE")}`
    : "—";
}

function formatDisplayDate(isoDate: string, monthFormat: "short" | "long") {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return new Date(year, month - 1, day).toLocaleDateString("en-KE", {
    day: "numeric",
    month: monthFormat,
    year: "numeric",
  });
}

export function WeddingEventClient({ cars }: WeddingEventClientProps) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WeddingForm>(INITIAL_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const draftReady = useRef(false);

  // Restore the enquiry the customer was filling in, e.g. after signing in.
  useRestoreDraft<{ step: number; form: WeddingForm }>("wedding", (draft) => {
    if (draft && draft.form) {
      setForm({ ...INITIAL_FORM, ...draft.form });
      setStep(Math.min(Math.max(draft.step ?? 0, 0), 2));
      toast.message("We restored your wedding enquiry. Check it, then press Submit.");
    }
    draftReady.current = true;
  });

  // Keep the step and answers on this device until the enquiry is sent.
  useEffect(() => {
    if (draftReady.current && !requestId) saveDraft("wedding", { step, form });
  }, [step, form, requestId]);

  const minDate = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return localDateString(tomorrow);
  }, []);

  const sampledCars = useMemo(
    () => cars.filter((car) => form.sampleCarIds.includes(car.id)),
    [cars, form.sampleCarIds],
  );

  const updateForm = <K extends keyof WeddingForm>(
    key: K,
    value: WeddingForm[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const toggleCarType = (type: string) => {
    setForm((current) => ({
      ...current,
      preferredCarTypes: current.preferredCarTypes.includes(type)
        ? current.preferredCarTypes.filter((item) => item !== type)
        : [...current.preferredCarTypes, type],
    }));
  };

  const toggleSampleCar = (carId: string) => {
    setForm((current) => {
      const selected = current.sampleCarIds.includes(carId);
      if (!selected && current.sampleCarIds.length >= 12) {
        toast.error("You can select up to 12 reference vehicles.");
        return current;
      }
      return {
        ...current,
        sampleCarIds: selected
          ? current.sampleCarIds.filter((id) => id !== carId)
          : [...current.sampleCarIds, carId],
      };
    });
  };

  const validateStep = (targetStep = step) => {
    if (targetStep === 0) {
      if (!form.eventDate || form.eventDate < minDate) {
        toast.error("Select a wedding date starting from tomorrow.");
        return false;
      }
      const min = Number(form.budgetMin);
      const max = Number(form.budgetMax);
      if (
        !Number.isSafeInteger(min) ||
        !Number.isSafeInteger(max) ||
        min < 1 ||
        max < min
      ) {
        toast.error("Enter a valid minimum and maximum budget in KSh.");
        return false;
      }
      const count = Number(form.carCount);
      if (!Number.isInteger(count) || count < 1 || count > 30) {
        toast.error("Enter a vehicle count between 1 and 30.");
        return false;
      }
    }

    if (targetStep === 1) {
      if (form.preferredCarTypes.length === 0) {
        toast.error("Select at least one vehicle category.");
        return false;
      }
      if (form.colorScheme.trim().length < 2) {
        toast.error("Enter your colour scheme or styling preference.");
        return false;
      }
    }

    if (targetStep === 2) {
      if (form.contactName.trim().length < 2) {
        toast.error("Enter your full name.");
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim())) {
        toast.error("Enter a valid email address.");
        return false;
      }
      if (!/^\+?[\d\s()-]{9,20}$/.test(form.contactPhone.trim())) {
        toast.error("Enter a valid phone or WhatsApp number.");
        return false;
      }
    }

    return true;
  };

  const goNext = () => {
    if (validateStep(step)) {
      setStep((current) => Math.min(current + 1, 2));
    }
  };

  const handleStepClick = (targetIndex: number) => {
    if (isSubmitting || targetIndex === step) return;
    if (targetIndex < step) {
      setStep(targetIndex);
      return;
    }
    if (targetIndex === step + 1 && validateStep(step)) {
      setStep(targetIndex);
    }
  };

  const handleSubmit = async () => {
    if (
      !validateStep(0) ||
      !validateStep(1) ||
      !validateStep(2) ||
      isSubmitting
    ) {
      return;
    }
    const signedIn = await continueOrSignIn("wedding", { step, form }, window.location.pathname);
    if (!signedIn) return;

    setIsSubmitting(true);
    try {
      const request = await runCustomerAction(() =>
        createWeddingEventRequest({
          ...form,
          budgetMin: Number(form.budgetMin),
          budgetMax: Number(form.budgetMax),
          carCount: Number(form.carCount),
        }),
      );
      if (!request) return;
      clearDraft("wedding");
      setRequestId(request.id);
      toast.success("Wedding transport enquiry submitted.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedDateShort = formatDisplayDate(form.eventDate, "short");
  const formattedDateLong = formatDisplayDate(form.eventDate, "long");

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-neutral-950">
      {/* Background Image + Scrim (everything above the footer) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <AppImage
          src="/car/7.jpeg"
          alt="White wedding car decorated with flowers"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_42%] opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-black/85" />
      </div>

      {requestId ? (
        <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
          <Card className="rounded-2xl border-border/80 bg-card/95 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-semibold text-foreground sm:text-3xl">
              Enquiry received
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              Our events and fleet team will check availability for your date
              and send a tailored quote. Submitting this form does not reserve
              vehicles or confirm a booking.
            </p>

            <div className="mt-5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
              <span className="text-xs text-muted-foreground">Reference: </span>
              <span className="font-mono font-semibold text-foreground">
                {requestId.slice(0, 8).toUpperCase()}
              </span>
            </div>

            <Button asChild className="mt-6 w-full rounded-xl sm:w-auto">
              <Link href="/">Return to home</Link>
            </Button>
          </Card>
        </div>
      ) : (
        <>
          {/* Heading Over Background */}
          <section className="mx-auto max-w-6xl px-4 pb-8 pt-20 text-white sm:px-6 sm:pt-28 lg:px-8">
            <BackToHome tone="onDark" className="mb-7" />
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E6C795]">
                Nairobi &amp; Surroundings · Wedding Fleet
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-5xl">
                Wedding transport &amp; convoy planning.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                Share your event date, budget range, vehicle preferences, and
                styling notes to request a custom quote from our team.
              </p>
            </div>
          </section>

          {/* Multi-step Form + Summary Over Background */}
          <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:px-8">
            <div>
              {/* Stepper */}
              <p className="mb-3 text-sm font-medium text-foreground">
                Step {step + 1} of {STEPS.length}: {STEPS[step]}
              </p>
              <nav
                aria-label="Wedding enquiry steps"
                className="mb-5 grid grid-cols-3 gap-2"
              >
                {STEPS.map((title, index) => {
                  const active = step === index;
                  const complete = step > index;
                  const canJump = index < step;
                  return (
                    <button
                      key={title}
                      type="button"
                      disabled={!canJump}
                      onClick={() => handleStepClick(index)}
                      aria-current={active ? "step" : undefined}
                      className={`flex items-center gap-2.5 rounded-xl border p-3 text-left backdrop-blur-md transition-colors ${
                        active
                          ? "border-white/30 bg-card text-foreground shadow-md"
                          : complete
                            ? "border-white/15 bg-card/90 text-foreground hover:bg-card"
                            : "cursor-default border-white/10 bg-black/55 text-white/70"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          active
                            ? "bg-primary text-primary-foreground"
                            : complete
                              ? "bg-accent text-accent-foreground"
                              : "bg-white/15 text-white/80"
                        }`}
                      >
                        {complete ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <span className="truncate text-xs font-semibold sm:text-sm">
                        {title}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <Card className="rounded-2xl border-border/80 bg-card/95 p-5 shadow-2xl backdrop-blur-md sm:p-7">
                {/* Step 1 */}
                {step === 0 && (
                  <section
                    aria-labelledby="wedding-day-heading"
                    className="space-y-6"
                  >
                    <div>
                      <h2
                        id="wedding-day-heading"
                        className="font-display text-2xl font-semibold text-foreground"
                      >
                        Event date, budget &amp; vehicle count
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Give us a starting baseline so we can filter suitable
                        cars and packages.
                      </p>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="event-date">Wedding date</Label>
                        <div className="relative">
                          <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="event-date"
                            type="date"
                            min={minDate}
                            value={form.eventDate}
                            onChange={(event) =>
                              updateForm("eventDate", event.target.value)
                            }
                            className="pl-9"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="car-count">Number of vehicles</Label>
                        <Input
                          id="car-count"
                          type="number"
                          min={1}
                          max={30}
                          value={form.carCount}
                          onChange={(event) =>
                            updateForm("carCount", event.target.value)
                          }
                        />
                      </div>
                    </div>

                    <fieldset className="space-y-2">
                      <legend className="text-sm font-medium text-foreground">
                        Estimated budget range (KSh)
                      </legend>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label
                            htmlFor="budget-min"
                            className="text-xs font-normal text-muted-foreground"
                          >
                            Minimum (KSh)
                          </Label>
                          <div className="relative">
                            <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="budget-min"
                              type="number"
                              min={1}
                              step={1000}
                              inputMode="numeric"
                              placeholder="50000"
                              value={form.budgetMin}
                              onChange={(event) =>
                                updateForm("budgetMin", event.target.value)
                              }
                              className="pl-9"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor="budget-max"
                            className="text-xs font-normal text-muted-foreground"
                          >
                            Maximum (KSh)
                          </Label>
                          <div className="relative">
                            <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="budget-max"
                              type="number"
                              min={Number(form.budgetMin) || 1}
                              step={1000}
                              inputMode="numeric"
                              placeholder="150000"
                              value={form.budgetMax}
                              onChange={(event) =>
                                updateForm("budgetMax", event.target.value)
                              }
                              className="pl-9"
                            />
                          </div>
                        </div>
                      </div>
                    </fieldset>
                  </section>
                )}

                {/* Step 2 */}
                {step === 1 && (
                  <section
                    aria-labelledby="wedding-style-heading"
                    className="space-y-6"
                  >
                    <div>
                      <h2
                        id="wedding-style-heading"
                        className="font-display text-2xl font-semibold text-foreground"
                      >
                        Vehicle types, colours &amp; fleet references
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Choose the styles you want and optionally pick sample
                        cars from our fleet.
                      </p>
                    </div>

                    <fieldset className="space-y-2.5">
                      <legend className="text-sm font-medium text-foreground">
                        Preferred vehicle categories
                      </legend>
                      <div className="flex flex-wrap gap-2">
                        {CAR_TYPES.map((type) => {
                          const selected =
                            form.preferredCarTypes.includes(type);
                          return (
                            <button
                              key={type}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleCarType(type)}
                              className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                selected
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-background text-foreground hover:border-primary/40"
                              }`}
                            >
                              {type}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <Label>Reference vehicles from fleet</Label>
                          <p className="text-xs text-muted-foreground">
                            Optional · up to 12 for style reference (final
                            availability confirmed upon quote).
                          </p>
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">
                          {form.sampleCarIds.length}/12
                        </span>
                      </div>

                      {cars.length === 0 ? (
                        <p className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                          Fleet list is currently unavailable. Your category and
                          styling notes are still saved.
                        </p>
                      ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {cars.map((car) => {
                            const selected = form.sampleCarIds.includes(car.id);
                            return (
                              <button
                                key={car.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => toggleSampleCar(car.id)}
                                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                  selected
                                    ? "border-primary bg-primary/5"
                                    : "border-border/80 bg-background/70 hover:border-primary/40"
                                }`}
                              >
                                <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                                  {car.image && (
                                    <AppImage
                                      src={car.image}
                                      alt={car.name}
                                      fill
                                      sizes="64px"
                                      className="object-cover"
                                    />
                                  )}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium text-foreground">
                                    {car.name}
                                  </span>
                                  <span className="block truncate text-xs text-muted-foreground">
                                    {car.model}
                                    {car.type ? ` · ${car.type}` : ""}
                                  </span>
                                </span>
                                <span
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                    selected
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border text-transparent"
                                  }`}
                                >
                                  <Check className="h-3 w-3" />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="color-scheme">
                        Colour scheme / car colour preference
                      </Label>
                      <Input
                        id="color-scheme"
                        value={form.colorScheme}
                        maxLength={120}
                        onChange={(event) =>
                          updateForm("colorScheme", event.target.value)
                        }
                        placeholder="e.g. ivory cars with burgundy ribbons"
                      />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {COLOR_SUGGESTIONS.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() =>
                              updateForm("colorScheme", suggestion)
                            }
                            className="rounded-md border border-border/80 bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="venue">
                        Route / venues{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </Label>
                      <Input
                        id="venue"
                        maxLength={200}
                        value={form.venue}
                        onChange={(event) =>
                          updateForm("venue", event.target.value)
                        }
                        placeholder="e.g. Westlands residence to Karen garden venue"
                      />
                    </div>
                  </section>
                )}

                {/* Step 3 */}
                {step === 2 && (
                  <section
                    aria-labelledby="wedding-contact-heading"
                    className="space-y-6"
                  >
                    <div>
                      <h2
                        id="wedding-contact-heading"
                        className="font-display text-2xl font-semibold text-foreground"
                      >
                        Contact details &amp; review
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Where should we send your quote and follow up?
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="contact-name">Full name</Label>
                        <Input
                          id="contact-name"
                          autoComplete="name"
                          maxLength={120}
                          value={form.contactName}
                          onChange={(event) =>
                            updateForm("contactName", event.target.value)
                          }
                          placeholder="Your name"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="contact-email">Email address</Label>
                        <Input
                          id="contact-email"
                          type="email"
                          autoComplete="email"
                          maxLength={254}
                          value={form.contactEmail}
                          onChange={(event) =>
                            updateForm("contactEmail", event.target.value)
                          }
                          placeholder="you@example.com"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="contact-phone">Phone / WhatsApp</Label>
                        <Input
                          id="contact-phone"
                          type="tel"
                          autoComplete="tel"
                          maxLength={20}
                          value={form.contactPhone}
                          onChange={(event) =>
                            updateForm("contactPhone", event.target.value)
                          }
                          placeholder="+254 7XX XXX XXX"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="notes">
                          Schedule &amp; special notes{" "}
                          <span className="font-normal text-muted-foreground">
                            (optional)
                          </span>
                        </Label>
                        <textarea
                          id="notes"
                          value={form.notes}
                          maxLength={1500}
                          rows={3}
                          onChange={(event) =>
                            updateForm("notes", event.target.value)
                          }
                          placeholder="Pickup times, ribbon/decor preferences, or convoy stops"
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-muted/30 p-4">
                      <h3 className="text-sm font-semibold text-foreground">
                        Summary
                      </h3>
                      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Date
                          </dt>
                          <dd className="font-medium text-foreground">
                            {formattedDateLong ?? "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Budget
                          </dt>
                          <dd className="font-medium text-foreground">
                            KSh{" "}
                            <AnimatedNumber
                              value={Number(form.budgetMin) || 0}
                            />{" "}
                            – KSh{" "}
                            <AnimatedNumber
                              value={Number(form.budgetMax) || 0}
                            />
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Vehicles
                          </dt>
                          <dd className="font-medium text-foreground">
                            {form.carCount} ·{" "}
                            {form.preferredCarTypes.join(", ")}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Colour scheme
                          </dt>
                          <dd className="font-medium text-foreground">
                            {form.colorScheme}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="text-xs text-muted-foreground">
                            Reference cars
                          </dt>
                          <dd className="font-medium text-foreground">
                            {sampledCars.length
                              ? sampledCars.map((car) => car.name).join(", ")
                              : "None selected"}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Enquiry only — no booking or payment is made until you
                      confirm availability and pricing with our team.
                    </p>
                  </section>
                )}

                {/* Navigation Footer */}
                <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-5">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={step === 0 || isSubmitting}
                    onClick={() =>
                      setStep((current) => Math.max(current - 1, 0))
                    }
                    className="rounded-xl"
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                  </Button>

                  {step < 2 ? (
                    <Button
                      type="button"
                      onClick={goNext}
                      className="rounded-xl"
                    >
                      Continue
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => void handleSubmit()}
                      disabled={isSubmitting}
                      aria-busy={isSubmitting}
                      className="rounded-xl"
                    >
                      {isSubmitting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="mr-2 h-4 w-4" />
                      )}
                      {isSubmitting ? "Submitting…" : "Submit enquiry"}
                    </Button>
                  )}
                </div>
              </Card>
            </div>

            {/* Sticky Sidebar */}
            <aside className="space-y-3 lg:sticky lg:top-24">
              <Card className="rounded-2xl border-border/80 bg-card/95 p-5 shadow-xl backdrop-blur-md">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Enquiry Overview
                </h2>

                <dl className="mt-4 space-y-3.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Event date</dt>
                    <dd className="font-medium text-foreground">
                      {formattedDateShort ?? "Not set"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Budget</dt>
                    <dd className="font-medium text-foreground">
                      {form.budgetMin && form.budgetMax
                        ? `${formatCurrency(form.budgetMin)} – ${formatCurrency(form.budgetMax)}`
                        : "Not set"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Vehicles</dt>
                    <dd className="font-medium text-foreground">
                      {form.carCount || "1"}{" "}
                      {Number(form.carCount) === 1 ? "car" : "cars"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Reference cars</dt>
                    <dd className="font-medium text-foreground">
                      {form.sampleCarIds.length}
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 border-t border-border/70 pt-3.5 text-xs leading-relaxed text-muted-foreground">
                  We confirm live vehicle availability, driver allocation, and
                  pricing directly before locking in your event.
                </p>
              </Card>

              <p className="px-1 text-xs text-white/75">
                Prefer to speak directly?{" "}
                <a
                  href="tel:+254758500943"
                  className="inline-flex items-center gap-1 font-medium text-white underline-offset-4 hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" />
                  +254 758 500 943
                </a>
              </p>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
