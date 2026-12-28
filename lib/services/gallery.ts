"use server";

import { apiFetch } from "@/lib/api/client";

export interface GalleryEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  image_url: string;
  created_at: string;
}

/**
 * Gallery events, newest first, one page at a time.
 * The backend returns the full list; paging happens here until the backend gains a page param.
 */
export async function getGalleryEvents(page = 0, limit = 12): Promise<GalleryEvent[]> {
  try {
    const events = await apiFetch<GalleryEvent[]>("/gallery/", { revalidate: 300 });
    const sorted = [...events].sort((a, b) =>
      (b.event_date ?? "").localeCompare(a.event_date ?? ""),
    );
    return sorted.slice(page * limit, page * limit + limit);
  } catch (err) {
    console.error(`[gallery] getGalleryEvents failed: ${(err as Error).message}`);
    return [];
  }
}

/**
 * Car photos for the gallery grid, from the public car list. The backend has no endpoint that
 * lists raw storage files, so only photos of cars currently listed for hire appear here.
 */
export async function getCarGalleryImages(page = 0, limit = 12): Promise<string[]> {
  try {
    const cars = await apiFetch<{ image: string | null }[]>("/cars/", { revalidate: 300 });
    return cars
      .map((car) => car.image)
      .filter((url): url is string => Boolean(url))
      .slice(page * limit, page * limit + limit);
  } catch {
    return [];
  }
}

export async function deleteGalleryEvent(id: string): Promise<void> {
  await apiFetch<void>(`/staff/gallery/${id}/`, { method: "DELETE", auth: true });
}
