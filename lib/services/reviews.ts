import { apiFetch } from "@/lib/api/client";

export interface PublicReview {
  id: string;
  car_id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  author_name: string | null;
  date: string;
}

/** The backend returns only approved reviews on these public routes. */
interface BackendReview {
  id: string;
  car: string;
  rating: number;
  title: string | null;
  comment: string | null;
  author_name: string | null;
  date: string;
}

const toPublic = (r: BackendReview): PublicReview => ({
  id: r.id,
  car_id: r.car,
  rating: r.rating,
  title: r.title,
  comment: r.comment,
  author_name: r.author_name,
  date: r.date,
});

/** Approved reviews for one car, newest first. Public reads degrade to an empty list. */
export async function getApprovedReviewsForCar(carId: string, limit = 20): Promise<PublicReview[]> {
  try {
    const rows = await apiFetch<BackendReview[]>(`/reviews/car/${carId}/`, { revalidate: 300 });
    return rows.slice(0, limit).map(toPublic);
  } catch (error) {
    console.error(`[reviews] getApprovedReviewsForCar failed: ${error instanceof Error ? error.message : error}`);
    return [];
  }
}

/** Latest approved reviews across the fleet, for the homepage. */
export async function getRecentApprovedReviews(limit = 6): Promise<PublicReview[]> {
  try {
    const rows = await apiFetch<BackendReview[]>("/reviews/recent/", { revalidate: 300 });
    return rows.slice(0, limit).map(toPublic);
  } catch (error) {
    console.error(`[reviews] getRecentApprovedReviews failed: ${error instanceof Error ? error.message : error}`);
    return [];
  }
}
