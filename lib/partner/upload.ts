import { createClient } from "@/lib/supabase/client";

const BUCKET = "car-images";
const MAX_FILE_MB = 5;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/**
 * Uploads one car photo for a partner application to the public car-images bucket, under
 * partner-submissions/<user>/<application>/<car position>/. Returns its public URL.
 */
export async function uploadPartnerCarPhoto(
  file: File,
  userId: string,
  applicationId: string,
  position: number,
): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Photos must be JPEG, PNG or WebP.");
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`Each photo must be under ${MAX_FILE_MB}MB.`);

  const supabase = createClient();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `partner-submissions/${userId}/${applicationId}/${position}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    upsert: false,
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
