"use client";

import { uploadToPublicFolder } from "@/lib/upload-image";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Uploads a product photo to the public shop folder and returns its URL. Staff only. */
export async function uploadShopPhoto(file: File): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error("Use a JPG, PNG or WebP photo.");
  if (file.size > MAX_BYTES) throw new Error("Photos must be 5 MB or smaller.");
  return uploadToPublicFolder(file, "shop");
}
