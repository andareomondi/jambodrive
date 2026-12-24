/**
 * Rules for the partner application. Pure functions with no React or Node imports, so the
 * browser form and the server actions check the same things. The database re-checks the
 * final submission in submit_partner_application.
 */

export const CAR_TYPES = ["sedan", "suv", "coupe", "hatchback", "truck"] as const;
export const TRANSMISSIONS = ["manual", "automatic"] as const;
export const FUELS = ["petrol", "diesel", "hybrid", "electric"] as const;
export const MIN_CAR_PHOTOS = 5;
export const MAX_CARS = 10;
export const MIN_AGE_YEARS = 18;

export type CarType = (typeof CAR_TYPES)[number];
export type Transmission = (typeof TRANSMISSIONS)[number];
export type Fuel = (typeof FUELS)[number];

export type Checked<T> = { ok: true; value: T } | { ok: false; message: string };

export interface PersonalInput {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  phone: string;
  carCount: number;
}

export interface CarInput {
  manufacturer: string;
  model: string;
  year: number;
  type: CarType;
  transmission: Transmission;
  fuel: Fuel;
  seats: number;
  payoutPerDay: number;
  fuelConsumption: string;
  description: string;
  features: string[];
}

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}

/** Accepts 07.., 01.., 2547.., +2547.. (and 1.. mobile formats). Returns +254 form. */
export function normalizeKenyanPhone(raw: string): string | null {
  const compact = raw.replace(/[\s()-]/g, "");
  const match = /^(?:\+?254|0)?([17]\d{8})$/.exec(compact);
  return match ? `+254${match[1]}` : null;
}

export function validatePersonal(input: PersonalInput, today: Date = new Date()): Checked<PersonalInput & { phone: string }> {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (!firstName || firstName.length > 60) return fail("Enter your first name.");
  if (!lastName || lastName.length > 60) return fail("Enter your last name.");

  const dob = new Date(`${input.dateOfBirth}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth) || Number.isNaN(dob.getTime())) {
    return fail("Enter your date of birth.");
  }
  const cutoff = new Date(today);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - MIN_AGE_YEARS);
  if (dob > cutoff) return fail(`You must be ${MIN_AGE_YEARS} or older to offer a car.`);

  const phone = normalizeKenyanPhone(input.phone);
  if (!phone) return fail("Enter a valid Kenyan phone number, for example 0712 345 678.");

  if (!Number.isInteger(input.carCount) || input.carCount < 1 || input.carCount > MAX_CARS) {
    return fail(`Choose between 1 and ${MAX_CARS} cars.`);
  }

  return { ok: true, value: { firstName, lastName, dateOfBirth: input.dateOfBirth, phone, carCount: input.carCount } };
}

export function validateCar(input: CarInput, today: Date = new Date()): Checked<CarInput> {
  const manufacturer = input.manufacturer.trim();
  const model = input.model.trim();
  if (!manufacturer || manufacturer.length > 60) return fail("Enter the manufacturer, for example Toyota.");
  if (!model || model.length > 60) return fail("Enter the model, for example Prado.");

  const maxYear = today.getUTCFullYear() + 1;
  if (!Number.isInteger(input.year) || input.year < 1980 || input.year > maxYear) {
    return fail(`Enter a model year between 1980 and ${maxYear}.`);
  }
  if (!CAR_TYPES.includes(input.type)) return fail("Choose a car type.");
  if (!TRANSMISSIONS.includes(input.transmission)) return fail("Choose a transmission.");
  if (!FUELS.includes(input.fuel)) return fail("Choose a fuel type.");
  if (!Number.isInteger(input.seats) || input.seats < 1 || input.seats > 60) return fail("Enter the number of seats.");
  if (!Number.isFinite(input.payoutPerDay) || input.payoutPerDay <= 0) {
    return fail("Enter the payout you want per rented day, in KSh.");
  }

  return {
    ok: true,
    value: {
      manufacturer,
      model,
      year: input.year,
      type: input.type,
      transmission: input.transmission,
      fuel: input.fuel,
      seats: input.seats,
      payoutPerDay: Math.round(input.payoutPerDay),
      fuelConsumption: input.fuelConsumption.trim(),
      description: input.description.trim(),
      features: input.features.map((feature) => feature.trim()).filter(Boolean),
    },
  };
}

/** Public Supabase storage URLs for the car-images bucket, the only photos accepted. */
export function isCarPhotoUrl(url: string, supabaseUrl: string): boolean {
  try {
    const parsed = new URL(url);
    const base = new URL(supabaseUrl);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === base.hostname &&
      parsed.pathname.startsWith("/storage/v1/object/public/car-images/partner-submissions/")
    );
  } catch {
    return false;
  }
}

export function photoProgress(count: number): { complete: boolean; missing: number } {
  return { complete: count >= MIN_CAR_PHOTOS, missing: Math.max(0, MIN_CAR_PHOTOS - count) };
}
