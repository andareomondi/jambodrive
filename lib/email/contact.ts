import { createAdminClient } from "@/lib/payments-admin";
import type { Recipient } from "@/lib/email/parties";

/** Email and name of a profile, read with the admin client. Server code only. */
export async function profileContact(profileId: string | null | undefined): Promise<Recipient | null> {
  if (!profileId) return null;
  const { data } = await createAdminClient()
    .from("profiles")
    .select("full_name, email")
    .eq("id", profileId)
    .maybeSingle();
  return data?.email ? { email: data.email, name: data.full_name } : null;
}

/** The partner who owns a car, if it has one. Company-owned cars return null. */
export async function partnerForCar(carId: string | null | undefined): Promise<Recipient | null> {
  if (!carId) return null;
  const admin = createAdminClient();
  const { data: car } = await admin.from("cars").select("partner_id").eq("id", carId).maybeSingle();
  return profileContact(car?.partner_id);
}
