export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled" | "failed";
export type TransmissionType = "manual" | "automatic";
export type FuelType = "petrol" | "diesel" | "hybrid" | "electric";

export interface Car {
  id: string;
  name: string;
  model: string;
  year: number;
  price: number;
  rating: number | null;
  reviews: number | null;
  image: string | null;
  images: string[] | null;
  type: string | null;
  seats: number;
  transmission: TransmissionType;
  fuel: FuelType;
  fuel_consumption: string | null;
  features: string[] | null;
  description: string | null;
  available: boolean | null;
  chauffeured: boolean | null;
}

export type CarInsert = Omit<Car, "id" | "rating" | "reviews" | "available"> & {
  rating?: number;
  reviews?: number;
  available?: boolean;
};
export type CarUpdate = Partial<CarInsert>;

export interface Booking {
  id: string;
  car_id: string | null;
  profile_id: string | null;
  pickup_date: string;
  return_date: string;
  pickup_location: string;
  return_location: string;
  total_price: number;
  status: BookingStatus | null;
  insurance: boolean | null;
  additional_features: string[] | null;
  created_at: string | null;
  days: number | null;
  // M-Pesa / payment fields
  checkout_request_id: string | null;
  mpesa_receipt_number: string | null;
  mpesa_transaction_date: string | null;
  mpesa_phone: string | null;
  paid_amount: number | null;
  payment_failure_reason: string | null;
  // Facilitator flow
  facilitator_checkout_id: string | null;
  // Additional fee (damage, extras, etc.)
  additional_fee_status: string | null;
  additional_fee_receipt: string | null;
  additional_fee_amount: number | null;
  additional_fee_reason: string | null;
  // Misc
  notes: string | null;
  // Joined relations — present only when selected via Supabase joins
  cars?: Pick<Car, "name" | "image">;
  profiles?: Pick<Profile, "full_name" | "email" | "phone">;
}

export interface RentalSearch {
  pickupDate?: string;
  returnDate?: string;
  pickupLocation?: string;
  returnLocation?: string;
}

export type BookingInsert = Omit<
  Booking,
  | "id"
  | "created_at"
  | "status"
  | "cars"
  | "profiles"
  | "mpesa_receipt_number"
  | "mpesa_transaction_date"
  | "paid_amount"
  | "payment_failure_reason"
  | "additional_fee_status"
  | "additional_fee_receipt"
  | "additional_fee_amount"
  | "additional_fee_reason"
> & {
  status?: BookingStatus;
};

export type BookingStatusUpdate = Pick<Booking, "status">;
export type BookingPaymentUpdate = Pick<
  Booking,
  | "mpesa_receipt_number"
  | "mpesa_transaction_date"
  | "paid_amount"
  | "payment_failure_reason"
  | "checkout_request_id"
>;

export type ProfileRole = "customer" | "super_admin" | "facilitator";

export interface Profile {
  id: string;
  updated_at: string | null;
  full_name: string | null;
  role: ProfileRole | null;
  total_bookings: number | null;
  email: string | null;
  phone: string | null;
  profile_image: string | null;
  join_date: string | null;
}

export type ProfileUpdate = Partial<
  Pick<Profile, "full_name" | "phone" | "profile_image" | "role">
>;

export interface SupportRequest {
  id: number;
  created_at: string;
  subject: string | null;
  category: string | null;
  message: string | null;
}

export type SupportRequestInsert = Omit<SupportRequest, "id" | "created_at">;

export type AirportPickupStatus =
  | "pending_payment"
  | "payment_failed"
  | "requested"
  | "accepted"
  | "in_progress"
  | "completed"
  | "rejected"
  | "cancelled";

export type AirportPickupPaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded";

export interface AirportPickupRate {
  id: string;
  airport_code: string;
  airport_name: string;
  destination: string;
  fare_amount: number;
  currency: "KES";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AirportPickup {
  id: string;
  customer_id: string;
  rate_id: string;
  airport_code: string;
  airport_name: string;
  destination: string;
  fare_amount: number;
  currency: "KES";
  arrival_at: string;
  flight_number: string;
  passenger_count: number;
  luggage_count: number;
  contact_phone: string;
  customer_notes: string | null;
  status: AirportPickupStatus;
  payment_status: AirportPickupPaymentStatus;
  checkout_request_id: string | null;
  mpesa_receipt_number: string | null;
  mpesa_transaction_date: string | null;
  mpesa_phone: string | null;
  paid_amount: number | null;
  payment_failure_reason: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Pick<Profile, "full_name" | "email">;
}

export type TourCategory = "Safari" | "Day trip" | "Nature" | "Coast";

export interface Tour {
  id: string;
  slug: string;
  title: string;
  location: string;
  duration: string;
  category: TourCategory;
  description: string;
  highlights: string[];
  image_url: string;
  image_alt: string;
  color_palette: string[];
  mood: string;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export type TourRequestStatus =
  | "new"
  | "contacted"
  | "awaiting_payment"
  | "paid"
  | "declined"
  | "cancelled";

export type TourPaymentStatus = "not_started" | "pending" | "failed" | "paid";

export interface TourRequest {
  id: string;
  tour_id: string | null;
  tour_title: string;
  customer_id: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  travel_date: string;
  group_size: number;
  customer_notes: string | null;
  itinerary_details: string | null;
  admin_notes: string | null;
  final_amount: number | null;
  status: TourRequestStatus;
  payment_status: TourPaymentStatus;
  payment_attempts: number;
  checkout_request_id: string | null;
  mpesa_receipt_number: string | null;
  mpesa_transaction_date: string | null;
  mpesa_phone: string | null;
  paid_amount: number | null;
  payment_failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export type WeddingEventRequestStatus =
  | "new"
  | "contacted"
  | "quoted"
  | "confirmed"
  | "cancelled"
  | "spam";

export type WeddingEventPaymentStatus =
  | "unpaid"
  | "pending"
  | "partial"
  | "paid"
  | "failed";

export interface WeddingEventRequest {
  id: string;
  customer_id: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  event_date: string;
  budget_min: number;
  budget_max: number;
  car_count: number;
  preferred_car_types: string[];
  color_scheme: string;
  sample_car_ids: string[];
  venue: string | null;
  notes: string | null;
  status: WeddingEventRequestStatus;
  admin_notes: string | null;
  quote_amount: number | null;
  quote_notes: string | null;
  contact_method: "email" | "whatsapp" | "call" | null;
  payment_status: WeddingEventPaymentStatus;
  checkout_request_id: string | null;
  payment_attempts: number;
  mpesa_receipt_number: string | null;
  mpesa_transaction_date: string | null;
  mpesa_phone: string | null;
  paid_amount: number | null;
  payment_failure_reason: string | null;
  created_at: string;
  updated_at: string;
}
