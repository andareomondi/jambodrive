"use server";

import { apiFetch } from "@/lib/api/client";
import { createPublicClient } from "@/lib/supabase/public";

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

export async function getCarGalleryImages(page = 0, limit = 12): Promise<string[]> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase.storage
      .from("car-images")
      .list("cars", {
        limit: limit,
        offset: page * limit,
        sortBy: { column: "created_at", order: "desc" },
      });

    if (error || !data) return [];

    return data
      .filter((f) => f.name && !f.name.startsWith("."))
      .map((f) => {
        const { data: urlData } = supabase.storage
          .from("car-images")
          .getPublicUrl(`cars/${f.name}`);
        return urlData.publicUrl;
      });
  } catch {
    return [];
  }
}

export async function deleteGalleryEvent(id: string): Promise<void> {
  await apiFetch<void>(`/staff/gallery/${id}/`, { method: "DELETE", auth: true });
}
