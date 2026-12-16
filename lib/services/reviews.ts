import { createPublicClient } from "@/lib/supabase/public";

export interface PublicReview {
  id: string;
  car_id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  author_name: string | null;
  date: string;
}

const PUBLIC_REVIEW_COLUMNS = "id, car_id, rating, title, comment, author_name, date";

/** Approved reviews for one car, newest first. Public reads degrade to an empty list. */
export async function getApprovedReviewsForCar(carId: string, limit = 20): Promise<PublicReview[]> {
  const { data, error } = await createPublicClient()
    .from("reviews")
    .select(PUBLIC_REVIEW_COLUMNS)
    .eq("car_id", carId)
    .eq("status", "approved")
    .order("date", { ascending: false })
    .limit(limit);

  if (error) {
    console.error(`[reviews] getApprovedReviewsForCar failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as PublicReview[];
}

/** Latest approved reviews across the fleet, for the homepage. */
export async function getRecentApprovedReviews(limit = 6): Promise<PublicReview[]> {
  const { data, error } = await createPublicClient()
    .from("reviews")
    .select(PUBLIC_REVIEW_COLUMNS)
    .eq("status", "approved")
    .order("date", { ascending: false })
    .limit(limit);

  if (error) {
    console.error(`[reviews] getRecentApprovedReviews failed: ${error.message}`);
    return [];
  }
  return (data ?? []) as PublicReview[];
}
