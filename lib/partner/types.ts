/** Row shapes for the partner tables. Pure types, safe to import in client components. */

export type PartnerApplicationStatus = "draft" | "submitted" | "approved" | "rejected";

export interface PartnerApplication {
  id: string;
  profile_id: string;
  status: PartnerApplicationStatus;
  current_step: number;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  phone: string | null;
  email: string | null;
  car_count: number | null;
  agreed_to_review: boolean;
  submitted_at: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

export interface PartnerCarSubmission {
  id: string;
  application_id: string;
  position: number;
  manufacturer: string | null;
  model: string | null;
  year: number | null;
  type: string | null;
  transmission: "manual" | "automatic" | null;
  fuel: "petrol" | "diesel" | "hybrid" | "electric" | null;
  seats: number | null;
  payout_per_day: number | null;
  fuel_consumption: string | null;
  features: string[];
  description: string | null;
  /** Storage keys. Stored privately; use image_urls to display them. */
  images: string[];
  /** Short-lived read links, in the same order as images. */
  image_urls: string[];
  approved_car_id: string | null;
}

export interface PartnerState {
  application: PartnerApplication | null;
  cars: PartnerCarSubmission[];
}

/** A car owned by an approved partner, as listed in the partner dashboard. */
export interface PartnerOwnedCar {
  id: string;
  name: string;
  model: string;
  year: number;
  price: number;
  partner_payout_per_day: number | null;
  image: string | null;
  available: boolean | null;
}

export interface PartnerBooking {
  id: string;
  car_id: string | null;
  pickup_date: string;
  return_date: string;
  pickup_location: string;
  return_location: string;
  status: string | null;
  total_price: number;
  days: number | null;
  cars: { name: string; model: string; partner_payout_per_day: number | null } | null;
}
