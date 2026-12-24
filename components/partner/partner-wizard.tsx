"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Check, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppImage } from "@/components/ui/app-image";
import { runCustomerAction } from "@/lib/actions/run-customer-action";
import {
  savePartnerCar,
  savePartnerCarPhotos,
  savePartnerPersonal,
  setPartnerStep,
  submitPartnerApplication,
} from "@/lib/actions/partner";
import { uploadPartnerCarPhoto } from "@/lib/partner/upload";
import { CAR_TYPES, FUELS, MAX_CARS, MIN_CAR_PHOTOS, TRANSMISSIONS } from "@/lib/partner/validation";
import type { PartnerApplication, PartnerCarSubmission, PartnerState } from "@/lib/partner/types";

interface PersonalForm {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  phone: string;
  carCount: string;
}

interface CarForm {
  manufacturer: string;
  model: string;
  year: string;
  type: string;
  transmission: string;
  fuel: string;
  seats: string;
  payout: string;
  fuelConsumption: string;
  description: string;
  features: string;
}

const STEPS = ["Your details", "Your cars", "Review and submit"];

function emptyCar(): CarForm {
  return {
    manufacturer: "",
    model: "",
    year: "",
    type: "",
    transmission: "",
    fuel: "",
    seats: "",
    payout: "",
    fuelConsumption: "",
    description: "",
    features: "",
  };
}

function carFormFrom(car: PartnerCarSubmission | undefined): CarForm {
  if (!car) return emptyCar();
  return {
    manufacturer: car.manufacturer ?? "",
    model: car.model ?? "",
    year: car.year ? String(car.year) : "",
    type: car.type ?? "",
    transmission: car.transmission ?? "",
    fuel: car.fuel ?? "",
    seats: car.seats ? String(car.seats) : "",
    payout: car.payout_per_day ? String(car.payout_per_day) : "",
    fuelConsumption: car.fuel_consumption ?? "",
    description: car.description ?? "",
    features: (car.features ?? []).join(", "),
  };
}

function hasDetails(car: PartnerCarSubmission | undefined): boolean {
  return Boolean(
    car?.manufacturer && car.model && car.year && car.type && car.transmission && car.fuel && car.seats && car.payout_per_day,
  );
}

function carReady(car: PartnerCarSubmission | undefined): boolean {
  return hasDetails(car) && (car?.images.length ?? 0) >= MIN_CAR_PHOTOS;
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

const selectClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function PartnerWizard({
  initialState,
  userId,
  accountEmail,
}: {
  initialState: PartnerState;
  userId: string;
  accountEmail: string;
}) {
  const initialApp = initialState.application;
  const [application, setApplication] = useState<PartnerApplication | null>(initialApp);
  const [cars, setCars] = useState<PartnerCarSubmission[]>(initialState.cars);
  const [step, setStep] = useState(() => {
    if (!initialApp) return 1;
    return Math.min(Math.max(initialApp.current_step, 1), 3);
  });
  const [activeCar, setActiveCar] = useState(1);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [reference, setReference] = useState<string | null>(null);

  const [personal, setPersonal] = useState<PersonalForm>({
    firstName: initialApp?.first_name ?? "",
    lastName: initialApp?.last_name ?? "",
    dateOfBirth: initialApp?.date_of_birth ?? "",
    phone: initialApp?.phone ?? "",
    carCount: String(initialApp?.car_count ?? 1),
  });
  const [carForms, setCarForms] = useState<Record<number, CarForm>>(() =>
    Object.fromEntries(
      Array.from({ length: initialApp?.car_count ?? 1 }, (_, index) => [
        index + 1,
        carFormFrom(initialState.cars.find((car) => car.position === index + 1)),
      ]),
    ),
  );

  const carCount = application?.car_count ?? Number(personal.carCount);
  const carAt = (position: number) => cars.find((car) => car.position === position);
  const readyCount = Array.from({ length: carCount }, (_, i) => carReady(carAt(i + 1))).filter(Boolean).length;

  if (application?.status === "submitted" || application?.status === "approved" || application?.status === "rejected") {
    return <SubmittedNotice application={application} />;
  }

  function applyState(state: PartnerState) {
    setApplication(state.application);
    setCars(state.cars);
    const count = state.application?.car_count ?? 0;
    setCarForms((current) => {
      const next: Record<number, CarForm> = {};
      for (let position = 1; position <= count; position += 1) {
        const saved = state.cars.find((car) => car.position === position);
        next[position] = saved ? carFormFrom(saved) : current[position] ?? emptyCar();
      }
      return next;
    });
  }

  async function submitPersonal(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const state = await runCustomerAction(() =>
      savePartnerPersonal({
        firstName: personal.firstName,
        lastName: personal.lastName,
        dateOfBirth: personal.dateOfBirth,
        phone: personal.phone,
        carCount: Number(personal.carCount),
      }),
    );
    setBusy(false);
    if (!state) return;
    applyState(state);
    setActiveCar(1);
    setStep(2);
    toast.success("Your details are saved.");
  }

  async function saveCar(position: number) {
    const form = carForms[position];
    setBusy(true);
    const saved = await runCustomerAction(() =>
      savePartnerCar(position, {
        manufacturer: form.manufacturer,
        model: form.model,
        year: Number(form.year),
        type: form.type as (typeof CAR_TYPES)[number],
        transmission: form.transmission as (typeof TRANSMISSIONS)[number],
        fuel: form.fuel as (typeof FUELS)[number],
        seats: Number(form.seats),
        payoutPerDay: Number(form.payout),
        fuelConsumption: form.fuelConsumption,
        description: form.description,
        features: form.features.split(","),
      }),
    );
    setBusy(false);
    if (!saved) return;
    setCars((current) => {
      const others = current.filter((car) => car.position !== position);
      const existing = current.find((car) => car.position === position);
      const updated = saved.find((car) => car.position === position);
      return [...others, { ...(existing ?? updated!), ...updated! }].sort((a, b) => a.position - b.position);
    });
    toast.success(`Car ${position} details saved.`);
  }

  async function addPhotos(position: number, files: FileList | null) {
    if (!files || files.length === 0 || !application) return;
    const current = carAt(position)?.images ?? [];
    const room = 30 - current.length;
    if (room <= 0) return toast.error("You have reached the photo limit for this car.");
    const chosen = Array.from(files).slice(0, room);

    setBusy(true);
    try {
      const uploaded: string[] = [];
      for (const file of chosen) {
        uploaded.push(await uploadPartnerCarPhoto(file, userId, application.id, position));
      }
      const result = await runCustomerAction(() => savePartnerCarPhotos(position, [...current, ...uploaded]));
      if (result) {
        setCars((existing) => existing.map((car) => (car.position === position ? { ...car, images: [...current, ...uploaded] } : car)));
        toast.success(`${uploaded.length} photo(s) added.`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Photos could not be uploaded.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(position: number, url: string) {
    const next = (carAt(position)?.images ?? []).filter((image) => image !== url);
    setBusy(true);
    const result = await runCustomerAction(() => savePartnerCarPhotos(position, next));
    setBusy(false);
    if (result) {
      setCars((existing) => existing.map((car) => (car.position === position ? { ...car, images: next } : car)));
    }
  }

  async function goTo(target: 1 | 2 | 3) {
    if (target === 3) {
      const missing = Array.from({ length: carCount }, (_, i) => i + 1).find((position) => !carReady(carAt(position)));
      if (missing) {
        setActiveCar(missing);
        toast.error(`Car ${missing} needs its details and at least ${MIN_CAR_PHOTOS} photos first.`);
        return;
      }
    }
    setBusy(true);
    const ok = await runCustomerAction(() => setPartnerStep(target));
    setBusy(false);
    if (ok !== null) setStep(target);
  }

  async function submit() {
    setBusy(true);
    const result = await runCustomerAction(() => submitPartnerApplication(agreed));
    setBusy(false);
    if (result) {
      setReference(result.reference);
      setApplication((current) => (current ? { ...current, status: "submitted", submitted_at: new Date().toISOString() } : current));
    }
  }

  if (reference) {
    return (
      <Card className="p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700">
          <Check className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-semibold">Request submitted</h2>
        <p className="text-muted-foreground">
          Reference <strong>{reference}</strong>. Our team has been notified and a confirmation has been sent to your email.
          Nothing is listed for hire until your request is approved.
        </p>
        <Button asChild>
          <Link href="/dashboard/partner">Go to my partner dashboard</Link>
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const done = step > number;
          const current = step === number;
          return (
            <li
              key={label}
              className={`rounded-lg border p-3 text-sm ${current ? "border-primary bg-primary/5" : "border-border"}`}
            >
              <span className="flex items-center gap-2 font-medium">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${done ? "bg-emerald-600 text-white" : current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : number}
                </span>
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">Your progress is saved as you go, so you can leave and come back.</p>

      {step === 1 ? (
        <Card className="p-6">
          <form onSubmit={submitPersonal} className="grid gap-4 sm:grid-cols-2">
            <Field label="First name">
              <Input required maxLength={60} value={personal.firstName} onChange={(e) => setPersonal({ ...personal, firstName: e.target.value })} />
            </Field>
            <Field label="Last name">
              <Input required maxLength={60} value={personal.lastName} onChange={(e) => setPersonal({ ...personal, lastName: e.target.value })} />
            </Field>
            <Field label="Date of birth" hint="You must be 18 or older.">
              <Input type="date" required value={personal.dateOfBirth} onChange={(e) => setPersonal({ ...personal, dateOfBirth: e.target.value })} />
            </Field>
            <Field label="Phone number" hint="Kenyan mobile, for example 0712 345 678.">
              <Input type="tel" required value={personal.phone} onChange={(e) => setPersonal({ ...personal, phone: e.target.value })} />
            </Field>
            <Field label="Email" hint="Your account email. Confirmations are sent here.">
              <Input value={accountEmail} readOnly disabled />
            </Field>
            <Field label="How many cars will you offer?">
              <select className={selectClass} value={personal.carCount} onChange={(e) => setPersonal({ ...personal, carCount: e.target.value })}>
                {Array.from({ length: MAX_CARS }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : null}
                Save and continue
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {step === 2 ? (
        <Card className="p-6 space-y-6">
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: carCount }, (_, i) => i + 1).map((position) => (
              <button
                key={position}
                type="button"
                onClick={() => setActiveCar(position)}
                className={`rounded-full border px-4 py-1.5 text-sm ${activeCar === position ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
              >
                Car {position} {carReady(carAt(position)) ? "✓" : ""}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {readyCount} of {carCount} car(s) ready. Each car needs its details and at least {MIN_CAR_PHOTOS} photos.
          </p>

          {Array.from({ length: carCount }, (_, i) => i + 1)
            .filter((position) => position === activeCar)
            .map((position) => {
              const form = carForms[position] ?? emptyCar();
              const set = (patch: Partial<CarForm>) => setCarForms((current) => ({ ...current, [position]: { ...form, ...patch } }));
              const photos = carAt(position)?.images ?? [];
              return (
                <div key={position} className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Manufacturer" hint="For example Toyota, Mercedes-Benz, Subaru.">
                      <Input maxLength={60} value={form.manufacturer} onChange={(e) => set({ manufacturer: e.target.value })} />
                    </Field>
                    <Field label="Model" hint="For example Prado, C200, Forester.">
                      <Input maxLength={60} value={form.model} onChange={(e) => set({ model: e.target.value })} />
                    </Field>
                    <Field label="Model year">
                      <Input type="number" min={1980} value={form.year} onChange={(e) => set({ year: e.target.value })} />
                    </Field>
                    <Field label="Car type">
                      <select className={selectClass} value={form.type} onChange={(e) => set({ type: e.target.value })}>
                        <option value="">Choose a type</option>
                        {CAR_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type.toUpperCase() === "SUV" ? "SUV" : type[0].toUpperCase() + type.slice(1)}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Transmission">
                      <select className={selectClass} value={form.transmission} onChange={(e) => set({ transmission: e.target.value })}>
                        <option value="">Choose</option>
                        {TRANSMISSIONS.map((item) => (
                          <option key={item} value={item}>
                            {item[0].toUpperCase() + item.slice(1)}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Fuel">
                      <select className={selectClass} value={form.fuel} onChange={(e) => set({ fuel: e.target.value })}>
                        <option value="">Choose</option>
                        {FUELS.map((item) => (
                          <option key={item} value={item}>
                            {item[0].toUpperCase() + item.slice(1)}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Seats">
                      <Input type="number" min={1} max={60} value={form.seats} onChange={(e) => set({ seats: e.target.value })} />
                    </Field>
                    <Field label="Your payout per rented day (KSh)" hint="What you receive for each day the car is hired.">
                      <Input type="number" min={1} value={form.payout} onChange={(e) => set({ payout: e.target.value })} />
                    </Field>
                    <Field label="Fuel consumption (optional)" hint="For example 8.5 l/100km.">
                      <Input maxLength={40} value={form.fuelConsumption} onChange={(e) => set({ fuelConsumption: e.target.value })} />
                    </Field>
                    <Field label="Features (optional)" hint="Separate with commas: Sunroof, Leather, Reverse camera.">
                      <Input value={form.features} onChange={(e) => set({ features: e.target.value })} />
                    </Field>
                  </div>
                  <Field label="Description (optional)">
                    <textarea
                      rows={3}
                      maxLength={1000}
                      className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm"
                      value={form.description}
                      onChange={(e) => set({ description: e.target.value })}
                    />
                  </Field>
                  <div className="flex justify-end">
                    <Button type="button" variant="secondary" disabled={busy} onClick={() => saveCar(position)}>
                      Save car {position} details
                    </Button>
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-medium">
                      Photos: {photos.length} of at least {MIN_CAR_PHOTOS}
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {photos.map((url) => (
                        <div key={url} className="relative aspect-video overflow-hidden rounded-md border">
                          <AppImage src={url} alt={`Car ${position} photo`} fill className="object-cover" />
                          <button
                            type="button"
                            aria-label="Remove photo"
                            onClick={() => removePhoto(position, url)}
                            className="absolute right-1 top-1 rounded-full bg-background/90 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-4 py-3 text-sm">
                      <ImagePlus className="h-4 w-4" />
                      Add photos (JPEG, PNG or WebP, up to 5MB each)
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="sr-only"
                        disabled={busy}
                        onChange={(e) => {
                          addPhotos(position, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })}

          <div className="flex items-center justify-between gap-3 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button type="button" disabled={busy} onClick={() => goTo(3)}>
              Review my application
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 3 ? (
        <Card className="p-6 space-y-6">
          <div>
            <h3 className="font-semibold">Your details</h3>
            <p className="text-sm text-muted-foreground">
              {application?.first_name} {application?.last_name} · {application?.phone} · {application?.email}
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">Your cars</h3>
            <ul className="divide-y rounded-md border">
              {Array.from({ length: carCount }, (_, i) => i + 1).map((position) => {
                const car = carAt(position);
                return (
                  <li key={position} className="flex items-center justify-between gap-3 p-3 text-sm">
                    <span>
                      {car ? `${car.year} ${car.manufacturer} ${car.model}` : `Car ${position}`} ·{" "}
                      {car?.payout_per_day ? `KSh ${car.payout_per_day.toLocaleString("en-KE")} per day` : "no payout set"} ·{" "}
                      {car?.images.length ?? 0} photos
                    </span>
                    <span className={carReady(car) ? "text-emerald-700" : "text-destructive"}>{carReady(car) ? "Ready" : "Incomplete"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              I agree to submit this request for review. I understand that my cars are only listed for hire after Cosmara approves
              them, and that the details I have given are accurate.
            </span>
          </label>
          <div className="flex items-center justify-between gap-3 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => setStep(2)}>
              Back to cars
            </Button>
            <Button type="button" disabled={busy || !agreed} onClick={submit}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              Submit request for review
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function SubmittedNotice({ application }: { application: PartnerApplication }) {
  const reference = application.id.slice(0, 8).toUpperCase();
  const copy =
    application.status === "submitted"
      ? "Your request is with our team. You will get an email when it is decided."
      : application.status === "approved"
        ? "Your cars have been approved and are listed for hire."
        : "Your request was not approved this time. Check your email for details.";
  return (
    <Card className="p-8 text-center space-y-4">
      <h2 className="text-2xl font-semibold">Application {application.status}</h2>
      <p className="text-muted-foreground">
        Reference <strong>{reference}</strong>. {copy}
      </p>
      <Button asChild variant="outline">
        <Link href="/dashboard/partner">Back to my partner dashboard</Link>
      </Button>
    </Card>
  );
}
