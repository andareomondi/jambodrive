import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { Tour } from "@/types";

export async function getTours(): Promise<Tour[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("tours")
    .select("*")
    .eq("is_active", true)
    .order("sort_order")
    .order("title");

  if (error) {
    console.error(`[tours] getTours failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as Tour[];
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

/** The signed-in customer's own tour requests, newest first. Uses the database function, which filters by the caller. */
export async function getUserTourRequests(): Promise<CustomerTourRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_tour_requests");
  if (error) throw new Error(`getUserTourRequests: ${error.message}`);
  return (data ?? []) as CustomerTourRequest[];
}
