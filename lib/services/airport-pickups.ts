import { apiFetch } from "@/lib/api/client";
import type { AirportPickup, AirportPickupRate } from "@/types";

/**
 * Airport pickups as the Django backend returns them. The backend names the route
 * `rate` and the customer `customer`, and the staff view adds the customer's name.
 */
export interface BackendAirportPickup
  extends Omit<
    AirportPickup,
    | "customer_id"
    | "rate_id"
    | "checkout_request_id"
    | "mpesa_receipt_number"
    | "mpesa_transaction_date"
    | "mpesa_phone"
    | "admin_notes"
    | "profiles"
  > {
  rate: string;
  customer?: string;
  customer_name?: string | null;
  customer_email?: string | null;
  admin_notes?: string | null;
}

export function toAirportPickup(r: BackendAirportPickup, customerId?: string): AirportPickup {
  const { rate, customer, customer_name, customer_email, admin_notes, ...rest } = r;
  return {
    ...rest,
    customer_id: customerId ?? customer ?? "",
    rate_id: rate,
    admin_notes: admin_notes ?? null,
    checkout_request_id: null,
    mpesa_receipt_number: null,
    mpesa_transaction_date: null,
    mpesa_phone: null,
    profiles: customer_name
      ? { full_name: customer_name, email: customer_email ?? "" }
      : undefined,
  };
}

export async function getActiveAirportPickupRates(): Promise<AirportPickupRate[]> {
  return apiFetch<AirportPickupRate[]>("/airport/rates/", { revalidate: 60 });
}

/** The signed-in customer's own pickups. */
export async function getCustomerAirportPickups(customerId: string): Promise<AirportPickup[]> {
  const rows = await apiFetch<BackendAirportPickup[]>("/airport/mine/", { auth: true });
  return rows.map((r) => toAirportPickup(r, customerId));
}

/** Every pickup, for staff. Facilitators and super admins both see them. */
export async function getStaffAirportPickups(): Promise<AirportPickup[]> {
  const rows = await apiFetch<BackendAirportPickup[]>("/staff/airport/", { auth: true });
  return rows.map((r) => toAirportPickup(r));
}
