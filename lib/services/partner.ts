import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  PartnerApplication,
  PartnerBooking,
  PartnerCarSubmission,
  PartnerOwnedCar,
  PartnerState,
} from "@/lib/partner/types";

/**
 * Reads for the partner flow. Each function takes the signed-in user's Supabase client, so
 * row-level security limits what comes back to that person's own applications and cars.
 */

const APPLICATION_COLUMNS =
  "id, profile_id, status, current_step, first_name, last_name, date_of_birth, phone, email, car_count, agreed_to_review, submitted_at, reviewed_at, review_notes, created_at";

const CAR_COLUMNS =
  "id, application_id, position, manufacturer, model, year, type, transmission, fuel, seats, payout_per_day, fuel_consumption, features, description, images, approved_car_id";

export async function getMyPartnerState(supabase: SupabaseClient, userId: string): Promise<PartnerState> {
  const { data: application, error } = await supabase
    .from("partner_applications")
    .select(APPLICATION_COLUMNS)
    .eq("profile_id", userId)
    .in("status", ["draft", "submitted"])
    .maybeSingle();
  if (error) throw new Error(`Could not load your application: ${error.message}`);
  if (!application) return { application: null, cars: [] };

  const cars = await getApplicationCars(supabase, application.id);
  return { application: application as PartnerApplication, cars };
}

export async function getApplicationCars(supabase: SupabaseClient, applicationId: string): Promise<PartnerCarSubmission[]> {
  const { data, error } = await supabase
    .from("partner_car_submissions")
    .select(CAR_COLUMNS)
    .eq("application_id", applicationId)
    .order("position", { ascending: true });
  if (error) throw new Error(`Could not load your cars: ${error.message}`);
  return (data ?? []) as PartnerCarSubmission[];
}

/** Cars that an approved application turned into rentable cars for this partner. */
export async function getPartnerOwnedCars(supabase: SupabaseClient, userId: string): Promise<PartnerOwnedCar[]> {
  const { data, error } = await supabase
    .from("cars")
    .select("id, name, model, year, price, partner_payout_per_day, image, available")
    .eq("partner_id", userId)
    .order("name", { ascending: true });
  if (error) throw new Error(`Could not load your cars: ${error.message}`);
  return (data ?? []) as PartnerOwnedCar[];
}

/** Bookings made on this partner's cars. Customer details are not selected. */
export async function getPartnerBookings(supabase: SupabaseClient, userId: string): Promise<PartnerBooking[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, car_id, pickup_date, return_date, pickup_location, return_location, status, total_price, days, cars!inner(name, model, partner_payout_per_day, partner_id)",
    )
    .eq("cars.partner_id", userId)
    .order("pickup_date", { ascending: false });
  if (error) throw new Error(`Could not load your bookings: ${error.message}`);
  return (data ?? []).map((row) => {
    const { cars, ...rest } = row as unknown as PartnerBooking & {
      cars: { name: string; model: string; partner_payout_per_day: number | null; partner_id: string } | null;
    };
    return {
      ...rest,
      cars: cars ? { name: cars.name, model: cars.model, partner_payout_per_day: cars.partner_payout_per_day } : null,
    };
  });
}
