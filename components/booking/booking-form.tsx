"use client";

import { useForm, Controller, useWatch } from "react-hook-form";
import * as Select from "@radix-ui/react-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ChevronDown, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { RENTAL_LOCATION_GROUPS } from "@/lib/constants/locations";

interface BookingFormProps {
  carName: string;
  dailyRate: number;
  showPriceEstimate?: boolean;
  loadingLabel?: string;
  onSubmit: (data: BookingFormData) => void;
  isLoading?: boolean;
  initialValues?: Partial<BookingFormData>;
}

export interface BookingFormData {
  pickupDate: string;
  returnDate: string;
  pickupLocation: string;
  returnLocation: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export function BookingForm({
  carName,
  dailyRate,
  showPriceEstimate = true,
  loadingLabel = "Preparing secure payment…",
  onSubmit,
  isLoading = false,
  initialValues,
}: BookingFormProps) {
  const {
    register,
    handleSubmit,
    control,
    getValues,
    formState: { errors },
  } = useForm<BookingFormData>({
    defaultValues: initialValues,
  });
  const [pickupDate, returnDate] = useWatch({
    control,
    name: ["pickupDate", "returnDate"],
  });
  const today = new Date();
  const todayLocal = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const pickupTime = pickupDate
    ? Date.parse(`${pickupDate}T12:00:00Z`)
    : Number.NaN;
  const returnTime = returnDate
    ? Date.parse(`${returnDate}T12:00:00Z`)
    : Number.NaN;
  const estimateDays =
    Number.isFinite(pickupTime) &&
    Number.isFinite(returnTime) &&
    returnTime > pickupTime
      ? Math.round((returnTime - pickupTime) / 86_400_000)
      : 0;
  const estimatedTotal = estimateDays * dailyRate;

  const onSubmitForm = (data: BookingFormData) => {
    if (data.returnDate <= data.pickupDate) {
      toast.error("Return date must be after pickup date");
      return;
    }
    onSubmit(data);
  };

  const LocationSelect = ({
    name,
    placeholder,
    id,
  }: {
    name: "pickupLocation" | "returnLocation";
    placeholder: string;
    id: string;
  }) => (
    <Controller
      name={name}
      control={control}
      rules={{ required: "This location is required" }}
      render={({ field }) => (
        <Select.Root onValueChange={field.onChange} value={field.value}>
          <Select.Trigger
            id={id}
            ref={field.ref}
            onBlur={field.onBlur}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${id}-error` : undefined}
            className={cn(
              "flex h-12 w-full items-center justify-between rounded-xl border bg-card px-4 text-base text-foreground transition-colors hover:border-foreground/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[placeholder]:text-muted-foreground",
              errors[name] ? "border-destructive" : "border-border",
            )}
          >
            <Select.Value placeholder={placeholder} />
            <Select.Icon>
              <ChevronDown className="h-4 w-4 opacity-50" />
            </Select.Icon>
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              position="popper"
              side="bottom"
              align="start"
              sideOffset={4}
              className="z-50 w-[var(--radix-select-trigger-width)] max-h-[var(--radix-select-content-available-height)] overflow-hidden rounded-md border border-border bg-card text-foreground shadow-md animate-in fade-in-80"
            >
              <Select.Viewport className="max-h-[min(60vh,var(--radix-select-content-available-height))] overflow-y-auto overscroll-contain p-1">
                {RENTAL_LOCATION_GROUPS.map((group) => (
                  <Select.Group key={group.county}>
                    <Select.Label className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                      {group.county}
                    </Select.Label>
                    {group.locations.map((location) => (
                      <Select.Item
                        key={location.id}
                        value={location.name}
                        className="relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent/10 focus:text-accent data-[state=checked]:text-accent"
                      >
                        <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
                          <Select.ItemIndicator>
                            <Check className="h-4 w-4" />
                          </Select.ItemIndicator>
                        </span>
                        <Select.ItemText>{location.name}</Select.ItemText>
                      </Select.Item>
                    ))}
                  </Select.Group>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      )}
    />
  );

  const fieldError = (id: string, message?: string) =>
    message ? (
      <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-destructive">
        {message}
      </p>
    ) : null;

  const inputClass = (invalid: boolean) =>
    cn(
      "h-12 w-full rounded-xl border bg-card px-4 text-base text-foreground placeholder:text-muted-foreground transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      invalid ? "border-destructive" : "border-border",
    );

  const fieldLabel = "mb-2 block text-sm font-medium text-foreground";

  return (
    <form onSubmit={handleSubmit(onSubmitForm)} aria-busy={isLoading} className="grid gap-10 lg:grid-cols-[1fr_340px] lg:gap-14">
      <div className="space-y-12">
        <section aria-labelledby="step-dates">
          <StepHeading id="step-dates" n={1} title="When do you need it?" />
          <div className="mt-6 grid overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-border">
            <div className="p-5">
              <Label htmlFor="pickupDate" className={fieldLabel}>Pickup</Label>
              <Input
                id="pickupDate"
                type="date"
                min={todayLocal}
                {...register("pickupDate", {
                  required: "Pickup date is required",
                  min: { value: todayLocal, message: "Pickup date cannot be in the past" },
                })}
                aria-invalid={Boolean(errors.pickupDate)}
                aria-describedby={errors.pickupDate ? "pickupDate-error" : undefined}
                className="h-11 border-0 bg-transparent px-0 text-lg font-medium shadow-none focus-visible:ring-0"
              />
              {fieldError("pickupDate", errors.pickupDate?.message)}
            </div>
            <div className="border-t border-border p-5 sm:border-t-0">
              <Label htmlFor="returnDate" className={fieldLabel}>Return</Label>
              <Input
                id="returnDate"
                type="date"
                min={pickupDate || todayLocal}
                {...register("returnDate", {
                  required: "Return date is required",
                  validate: (value) =>
                    !getValues("pickupDate") ||
                    value > getValues("pickupDate") ||
                    "Return date must be after pickup date",
                })}
                aria-invalid={Boolean(errors.returnDate)}
                aria-describedby={errors.returnDate ? "returnDate-error" : undefined}
                className="h-11 border-0 bg-transparent px-0 text-lg font-medium shadow-none focus-visible:ring-0"
              />
              {fieldError("returnDate", errors.returnDate?.message)}
            </div>
          </div>
        </section>

        <section aria-labelledby="step-places">
          <StepHeading id="step-places" n={2} title="Where will you collect and return it?" />
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="pickupLocation" className={fieldLabel}>Pickup location</Label>
              <LocationSelect id="pickupLocation" name="pickupLocation" placeholder="Choose a pickup point" />
              {fieldError("pickupLocation", errors.pickupLocation?.message)}
            </div>
            <div>
              <Label htmlFor="returnLocation" className={fieldLabel}>Return location</Label>
              <LocationSelect id="returnLocation" name="returnLocation" placeholder="Choose a return point" />
              {fieldError("returnLocation", errors.returnLocation?.message)}
            </div>
          </div>
        </section>

        <section aria-labelledby="step-you">
          <StepHeading id="step-you" n={3} title="Who is driving?" />
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="firstName" className={fieldLabel}>First name</Label>
              <Input
                id="firstName"
                autoComplete="given-name"
                {...register("firstName", { required: "First name is required" })}
                aria-invalid={Boolean(errors.firstName)}
                aria-describedby={errors.firstName ? "firstName-error" : undefined}
                className={inputClass(Boolean(errors.firstName))}
              />
              {fieldError("firstName", errors.firstName?.message)}
            </div>
            <div>
              <Label htmlFor="lastName" className={fieldLabel}>Last name</Label>
              <Input
                id="lastName"
                autoComplete="family-name"
                {...register("lastName", { required: "Last name is required" })}
                aria-invalid={Boolean(errors.lastName)}
                aria-describedby={errors.lastName ? "lastName-error" : undefined}
                className={inputClass(Boolean(errors.lastName))}
              />
              {fieldError("lastName", errors.lastName?.message)}
            </div>
            <div>
              <Label htmlFor="email" className={fieldLabel}>Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                {...register("email", {
                  required: "Email is required",
                  pattern: { value: /^\S+@\S+$/i, message: "Invalid email address" },
                })}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                className={inputClass(Boolean(errors.email))}
              />
              {fieldError("email", errors.email?.message)}
            </div>
            <div>
              <Label htmlFor="phone" className={fieldLabel}>Phone for M-Pesa</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="07XX XXX XXX"
                autoComplete="tel"
                {...register("phone", { required: "Phone number is required" })}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "phone-error" : undefined}
                className={inputClass(Boolean(errors.phone))}
              />
              {fieldError("phone", errors.phone?.message)}
            </div>
          </div>
        </section>

        <div className="border-t border-border pt-8">
          <Button
            type="submit"
            size="lg"
            className="h-14 w-full rounded-full bg-accent text-base font-semibold text-accent-foreground shadow-none hover:bg-accent/90 disabled:opacity-60"
            disabled={isLoading}
            aria-busy={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                {loadingLabel}
              </>
            ) : showPriceEstimate && estimateDays > 0 ? (
              `Continue to payment · KSh ${estimatedTotal.toLocaleString("en-KE")}`
            ) : !showPriceEstimate ? (
              "Submit viewing request"
            ) : (
              "Continue to payment"
            )}
          </Button>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            You pay securely on the next step. Nothing is charged yet.
          </p>
        </div>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start" aria-label="Booking summary">
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-7">
          <p className="font-display text-2xl font-medium leading-tight text-foreground">{carName}</p>
          {showPriceEstimate && (
            <p className="mt-1 text-sm text-muted-foreground">
              KSh {dailyRate.toLocaleString("en-KE")} a day
            </p>
          )}
          {showPriceEstimate && (
            <div className="mt-6 border-t border-border pt-6" aria-live="polite">
              {estimateDays > 0 ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    {estimateDays} {estimateDays === 1 ? "day" : "days"} × KSh {dailyRate.toLocaleString("en-KE")}
                  </p>
                  <p className="mt-1 font-display text-4xl font-medium text-foreground">
                    KSh {estimatedTotal.toLocaleString("en-KE")}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">Extras are added separately.</p>
                </>
              ) : (
                <p className="text-sm leading-6 text-muted-foreground">
                  Choose your dates to see the total for this car.
                </p>
              )}
            </div>
          )}
        </div>
      </aside>
    </form>
  );
}

function StepHeading({ id, n, title }: { id: string; n: number; title: string }) {
  return (
    <div className="flex items-baseline gap-4">
      <span aria-hidden="true" className="font-display text-3xl font-medium text-accent">
        {n}
      </span>
      <h3 id={id} className="font-display text-2xl font-medium text-foreground sm:text-3xl">
        {title}
      </h3>
    </div>
  );
}
