"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";
import { STAFF_ROLES, requireRole } from "@/lib/auth/require-role";

/**
 * Public image uploads. The backend issues the upload link and checks the folder, type and
 * size. The file itself goes straight to storage from the browser.
 */

export const PUBLIC_UPLOAD_FOLDERS = ["cars", "gallery", "tours", "shop"] as const;
export type PublicUploadFolder = (typeof PUBLIC_UPLOAD_FOLDERS)[number];

function toActionError(err: unknown): never {
  if (err instanceof ApiError) {
    throw new ActionError(err.status === 401 ? "unauthenticated" : "invalid", err.message);
  }
  throw err;
}

export async function presignPublicUpload(
  folder: PublicUploadFolder,
  contentType: string,
  size: number,
): Promise<ActionResult<{ key: string; upload_url: string }>> {
  return runAction("storage:presign", async () => {
    await requireRole(STAFF_ROLES);
    if (!PUBLIC_UPLOAD_FOLDERS.includes(folder)) throw new ActionError("invalid", "Unknown upload folder.");
    try {
      return await apiFetch<{ key: string; upload_url: string }>("/storage/presign/", {
        method: "POST",
        auth: true,
        body: { prefix: folder, content_type: contentType, size },
      });
    } catch (err) {
      toActionError(err);
    }
  });
}

/** Confirms the file is in storage and returns the URL the site should store. */
export async function confirmPublicUpload(key: string): Promise<ActionResult<{ public_url: string }>> {
  return runAction("storage:confirm", async () => {
    await requireRole(STAFF_ROLES);
    try {
      return await apiFetch<{ key: string; public_url: string }>("/storage/confirm/", {
        method: "POST",
        auth: true,
        body: { key },
      });
    } catch (err) {
      toActionError(err);
    }
  });
}

/** Deletes public images by URL. Anything outside the public folders is ignored by the backend. */
export async function deletePublicImages(urls: string[]): Promise<ActionResult<{ deleted: number }>> {
  return runAction("storage:delete", async () => {
    await requireRole(STAFF_ROLES);
    if (urls.length === 0) return { deleted: 0 };
    try {
      return await apiFetch<{ deleted: number }>("/storage/delete/", {
        method: "POST",
        auth: true,
        body: { urls },
      });
    } catch (err) {
      toActionError(err);
    }
  });
}
