import { apiFetch, ApiError } from "@/lib/api/client";
import { getCustomerAirportPickups } from "@/lib/services/airport-pickups";
import type { Booking, AirportPickup } from "@/types";

/** A booking as the Django backend returns it. */
export interface BackendBooking {
  id: string;
  car: string;
  car_name: string | null;
  car_image: string | null;
  car_price?: string | number | null;
  pickup_date: string;
  return_date: string;
  pickup_location: string;
  return_location: string;
  total_price: string | number;
  status: Booking["status"];
  insurance: boolean;
  additional_features: string[];
  days: number;
  notes: string;
  payment_failure_reason: string | null;
  additional_fee_status: string | null;
  additional_fee_amount: string | number | null;
  additional_fee_reason: string | null;
  created_at: string;
  customer?: string;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
}

/** Map a backend booking onto the frontend Booking shape the pages already use. */
export function toBooking(b: BackendBooking): Booking {
  const customer = b.customer ?? null;
  return {
    id: b.id,
    car_id: b.car,
    profile_id: customer,
    pickup_date: b.pickup_date,
    return_date: b.return_date,
    pickup_location: b.pickup_location,
    return_location: b.return_location,
    total_price: Number(b.total_price),
    status: b.status,
    insurance: b.insurance,
    additional_features: b.additional_features ?? [],
    created_at: b.created_at,
    days: b.days,
    checkout_request_id: null,
    mpesa_receipt_number: null,
    mpesa_transaction_date: null,
    mpesa_phone: null,
    paid_amount: null,
    payment_failure_reason: b.payment_failure_reason,
    facilitator_checkout_id: null,
    additional_fee_status: b.additional_fee_status,
    additional_fee_receipt: null,
    additional_fee_amount: b.additional_fee_amount === null ? null : Number(b.additional_fee_amount),
    additional_fee_reason: b.additional_fee_reason,
    notes: b.notes ?? null,
    cars: b.car_name
      ? ({ name: b.car_name, image: b.car_image ?? "", price: Number(b.car_price ?? 0) } as Booking["cars"])
      : undefined,
    profiles: b.customer_name !== undefined
      ? ({ full_name: b.customer_name ?? null, email: b.customer_email ?? null, phone: b.customer_phone ?? null } as Booking["profiles"])
      : undefined,
  };
}

const byNewest = (a: Booking, b: Booking) =>
  (b.created_at ?? "").localeCompare(a.created_at ?? "");

/** Every booking, newest first. Staff only. */
export async function getBookings(): Promise<Booking[]> {
  const rows = await apiFetch<BackendBooking[]>("/staff/bookings/", { auth: true });
  return rows.map(toBooking).sort(byNewest);
}

/** The signed-in customer's own bookings, newest first. */
export async function getUserBookings(_profileId?: string): Promise<Booking[]> {
  const rows = await apiFetch<BackendBooking[]>("/bookings/mine/", { auth: true });
  return rows.map(toBooking).sort(byNewest);
}

export async function getUserAirportPickups(
  customerId: string,
): Promise<AirportPickup[]> {
  return getCustomerAirportPickups(customerId);
}

/** One booking. Customers see their own; staff can open any. */
export async function getBookingById(id: string): Promise<Booking> {
  try {
    return toBooking(await apiFetch<BackendBooking>(`/bookings/${id}/`, { auth: true }));
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 404) throw err;
    return toBooking(await apiFetch<BackendBooking>(`/staff/bookings/${id}/`, { auth: true }));
  }
}
