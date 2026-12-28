"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";
import type { GalleryEvent } from "@/lib/services/gallery";

export async function createGalleryEvent(payload: {
  title: string;
  description: string | null;
  event_date: string | null;
  image_url: string;
}): Promise<GalleryEvent> {
  await requireRole(ADMIN_ROLES);

  const title = payload.title?.trim();
  const image_url = payload.image_url?.trim();
  if (!title || !image_url) throw new Error("A title and image are required.");

  try {
    return await apiFetch<GalleryEvent>("/staff/gallery/", {
      method: "POST",
      auth: true,
      body: { ...payload, title, image_url },
    });
  } catch (err) {
    if (err instanceof ApiError) throw new Error(err.message);
    throw err;
  }
}

export async function deleteGalleryEvent(id: string): Promise<void> {
  await requireRole(ADMIN_ROLES);
  try {
    await apiFetch(`/staff/gallery/${id}/`, { method: "DELETE", auth: true });
  } catch (err) {
    if (err instanceof ApiError) throw new Error(err.message);
    throw err;
  }
}
