import { apiFetch } from "@/lib/api/client";
import { getCurrentUser, type SessionUser } from "@/lib/auth/session";
import type { Profile, ProfileUpdate } from "@/types";

/** Map a backend account onto the frontend Profile shape. */
export function toProfile(u: SessionUser): Profile {
  return {
    id: u.id,
    updated_at: null,
    full_name: u.full_name || null,
    role: u.role,
    total_bookings: u.total_bookings,
    email: u.email,
    phone: u.phone || null,
    profile_image: u.profile_image,
    join_date: u.join_date,
  };
}

/** Every account, newest first. Super admins only. */
export async function getProfiles(): Promise<Profile[]> {
  const users = await apiFetch<SessionUser[]>("/staff/users/", { auth: true });
  return users.map(toProfile);
}

/**
 * One account. The signed-in user's own profile comes straight from /auth/me/;
 * anyone else is found in the staff list (super admins only).
 */
export async function getProfileById(profileId: string): Promise<Profile> {
  const me = await getCurrentUser();
  if (me && me.id === profileId) return toProfile(me);

  const users = await apiFetch<SessionUser[]>("/staff/users/", { auth: true });
  const found = users.find((u) => u.id === profileId);
  if (!found) throw new Error("getProfileById: profile not found");
  return toProfile(found);
}

/**
 * Update an account. The signed-in user can change their own name, phone and photo.
 * Changing a role is a super-admin action on the staff endpoint.
 */
export async function updateProfile(
  profileId: string,
  updates: ProfileUpdate,
): Promise<Profile> {
  const me = await getCurrentUser();
  const isSelf = me?.id === profileId;

  if (updates.role !== undefined) {
    const user = await apiFetch<SessionUser>(`/staff/users/${profileId}/role/`, {
      method: "PATCH",
      body: { role: updates.role },
      auth: true,
    });
    if (!isSelf) return toProfile(user);
  }

  const { role: _role, ...selfFields } = updates;
  if (Object.keys(selfFields).length === 0) {
    const current = await getProfileById(profileId);
    return current;
  }
  if (!isSelf) throw new Error("updateProfile: only the signed-in user can change these fields");

  const updated = await apiFetch<SessionUser>("/auth/me/", {
    method: "PATCH",
    body: selfFields,
    auth: true,
  });
  return toProfile(updated);
}
