"use client";

import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Uploads a product or vendor photo to the shop-media bucket and returns its public URL.
 * Only staff may upload (the bucket policy enforces it). Files get random names.
 */
export async function uploadShopPhoto(file: File, folder: "products" | "vendors"): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error("Use a JPG, PNG or WebP photo.");
  if (file.size > MAX_BYTES) throw new Error("Photos must be 5 MB or smaller.");

  const supabase = createClient();
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from("shop-media")
    .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
  if (error) throw new Error(error.message);

  return supabase.storage.from("shop-media").getPublicUrl(path).data.publicUrl;
}
