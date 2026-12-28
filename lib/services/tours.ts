import { apiFetch } from "@/lib/api/client";
import type { Tour } from "@/types";

/** Active tours in display order. Public and cached for five minutes. */
export async function getTours(): Promise<Tour[]> {
  try {
    return await apiFetch<Tour[]>("/tours/", { revalidate: 300 });
  } catch (err) {
    console.error(`[tours] getTours failed: ${(err as Error).message}`);
    return [];
  }
}

/** A tour request as the customer sees it. Internal admin notes are never included. */
export interface CustomerTourRequest {
  id: string;
  tour_id: string | null;
  tour_title: string;
  contact_name: string;
  travel_date: string;
  group_size: number;
  customer_notes: string | null;
  itinerary_details: string | null;
  final_amount: number | null;
  status: string;
  payment_status: "not_started" | "pending" | "failed" | "paid";
  payment_attempts: number;
  paid_amount: number | null;
  payment_failure_reason: string | null;
  mpesa_phone: string | null;
  mpesa_receipt_number: string | null;
  created_at: string;
  updated_at: string;
}

/** The signed-in customer's own tour requests, newest first. */
export async function getUserTourRequests(): Promise<CustomerTourRequest[]> {
  const rows = await apiFetch<
    Array<Omit<CustomerTourRequest, "tour_id" | "mpesa_phone" | "mpesa_receipt_number" | "updated_at"> & { tour: string | null }>
  >("/tours/mine/", { auth: true });
  return rows.map((r) => ({
    ...r,
    tour_id: r.tour,
    mpesa_phone: null,
    mpesa_receipt_number: null,
    updated_at: r.created_at,
  }));
}
