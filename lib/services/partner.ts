import { apiFetch } from "@/lib/api/client";
import type {
  PartnerApplication,
  PartnerBooking,
  PartnerCarSubmission,
  PartnerOwnedCar,
  PartnerState,
} from "@/lib/partner/types";

/**
 * Partner reads from the Django backend. The backend returns only the signed-in
 * partner's own applications, cars and bookings, and never renter contact details.
 * Decimal fields arrive as strings, so they are converted to numbers here.
 */

type Decimalish = string | number | null;
const num = (value: Decimalish): number | null => (value == null ? null : Number(value));

function toCar(car: Omit<PartnerCarSubmission, "payout_per_day"> & { payout_per_day: Decimalish }): PartnerCarSubmission {
  return { ...car, payout_per_day: num(car.payout_per_day) };
}

export async function getMyPartnerState(): Promise<PartnerState> {
  const app = await apiFetch<(PartnerApplication & { cars: Parameters<typeof toCar>[0][] }) | null>(
    "/partner/application/",
    { auth: true },
  );
  // Only an open draft or a submitted request belongs in the wizard.
  if (!app || (app.status !== "draft" && app.status !== "submitted")) {
    return { application: null, cars: [] };
  }
  const { cars, ...application } = app;
  return {
    application: application as PartnerApplication,
    cars: [...cars].map(toCar).sort((a, b) => a.position - b.position),
  };
}

/** Cars that an approved application turned into rentable cars for this partner. */
export async function getPartnerOwnedCars(): Promise<PartnerOwnedCar[]> {
  const cars = await apiFetch<
    (Omit<PartnerOwnedCar, "partner_payout_per_day" | "price"> & {
      price: Decimalish;
      partner_payout_per_day: Decimalish;
    })[]
  >("/partner/cars/", { auth: true });
  return cars
    .map((car) => ({
      ...car,
      price: Number(car.price),
      partner_payout_per_day: num(car.partner_payout_per_day),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

interface BackendPartnerBooking {
  id: string;
  car_id: string | null;
  car__name: string | null;
  car__model: string | null;
  car__partner_payout_per_day: Decimalish;
  pickup_date: string;
  return_date: string;
  pickup_location: string;
  return_location: string;
  total_price: Decimalish;
  status: string | null;
  days: number | null;
}

/** Bookings made on this partner's cars. The backend leaves out customer details. */
export async function getPartnerBookings(): Promise<PartnerBooking[]> {
  const rows = await apiFetch<BackendPartnerBooking[]>("/partner/bookings/", { auth: true });
  return rows
    .map((row) => ({
      id: row.id,
      car_id: row.car_id,
      pickup_date: row.pickup_date,
      return_date: row.return_date,
      pickup_location: row.pickup_location,
      return_location: row.return_location,
      status: row.status,
      total_price: Number(row.total_price),
      days: row.days,
      cars: row.car__name
        ? {
            name: row.car__name,
            model: row.car__model ?? "",
            partner_payout_per_day: num(row.car__partner_payout_per_day),
          }
        : null,
    }))
    .sort((a, b) => b.pickup_date.localeCompare(a.pickup_date));
}
