import { ApiError, apiFetch } from "@/lib/api/client";
import type { ProfileRole } from "@/types";

/** The signed-in user, as the backend's /auth/me/ returns it. */
export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  profile_image: string | null;
  role: ProfileRole;
  total_bookings: number;
  join_date: string;
  email_verified: boolean;
  is_partner: boolean;
}

/** The signed-in user for this request, or null when nobody is signed in. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    return await apiFetch<SessionUser>("/auth/me/", { auth: true });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return null;
    throw err;
  }
}
