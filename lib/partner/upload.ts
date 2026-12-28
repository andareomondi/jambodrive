"use client";

import { presignPartnerCarPhoto } from "@/lib/actions/partner";

const MAX_FILE_MB = 5;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/**
 * Uploads one car photo for a partner application. The backend issues a short-lived
 * upload link, the file goes straight to storage, and the storage key is returned.
 * The key is saved with the car afterwards, which makes the photo count.
 */
export async function uploadPartnerCarPhoto(file: File, position: number): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Photos must be JPEG, PNG or WebP.");
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`Each photo must be under ${MAX_FILE_MB}MB.`);

  const presigned = await presignPartnerCarPhoto(position, file.type, file.size);
  if (!presigned.ok) throw new Error(presigned.message);

  const res = await fetch(presigned.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) throw new Error("Upload failed. Try again.");
  return presigned.data.key;
}
