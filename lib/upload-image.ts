"use client";

import { confirmPublicUpload, deletePublicImages, presignPublicUpload, type PublicUploadFolder } from "@/lib/actions/storage";

const MAX_FILE_SIZE_MB = 5;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function validateFile(file: File): void {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error(`Invalid file type: ${file.type}. Allowed: JPEG, PNG, WebP, GIF`);
  }
  if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
    throw new Error(`File too large. Maximum size is ${MAX_FILE_SIZE_MB}MB`);
  }
}

async function optimizeImage(file: File): Promise<File> {
  if (
    file.type === "image/gif" ||
    file.size < 350 * 1024 ||
    typeof createImageBitmap === "undefined"
  ) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.type === "image/webp") return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the image for upload.");

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (!blob) throw new Error("Could not encode the image for upload.");
    if (blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${name}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified,
    });
  } finally {
    bitmap.close();
  }
}

/**
 * Uploads a file to a public folder. The backend issues a short-lived upload link, the
 * file goes straight to storage, and the backend confirms it and returns the public URL.
 */
export async function uploadToPublicFolder(file: File, folder: PublicUploadFolder): Promise<string> {
  validateFile(file);
  const optimized = await optimizeImage(file);

  const presigned = await presignPublicUpload(folder, optimized.type, optimized.size);
  if (!presigned.ok) throw new Error(presigned.message);

  const put = await fetch(presigned.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": optimized.type },
    body: optimized,
  });
  if (!put.ok) throw new Error("Upload failed. Try again.");

  const confirmed = await confirmPublicUpload(presigned.data.key);
  if (!confirmed.ok) throw new Error(confirmed.message);
  return confirmed.data.public_url;
}

export function uploadCarImage(file: File): Promise<string> {
  return uploadToPublicFolder(file, "cars");
}

/** Uploads several car photos, two at a time, and reports any failures together. */
export async function uploadCarImages(files: File[]): Promise<string[]> {
  files.forEach(validateFile);

  const results: PromiseSettledResult<string>[] = [];
  for (let i = 0; i < files.length; i += 2) {
    results.push(
      ...(await Promise.allSettled(files.slice(i, i + 2).map((file) => uploadCarImage(file)))),
    );
  }

  const urls: string[] = [];
  const errors: string[] = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") urls.push(result.value);
    else errors.push(`${files[i].name}: ${result.reason?.message ?? "Unknown error"}`);
  });

  if (errors.length > 0) throw new Error(`Some uploads failed:\n${errors.join("\n")}`);
  return urls;
}

/** Gallery event images. Stored in the public gallery folder. */
export function uploadEventImage(file: File): Promise<string> {
  return uploadToPublicFolder(file, "gallery");
}

export function uploadTourImage(file: File): Promise<string> {
  return uploadToPublicFolder(file, "tours");
}

export async function deleteCarImage(url: string): Promise<void> {
  await deleteCarImages([url]);
}

export async function deleteCarImages(urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  const result = await deletePublicImages(urls);
  if (!result.ok) throw new Error(result.message);
}
