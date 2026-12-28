import { getCurrentUser, type SessionUser } from "@/lib/auth/session";
import type { ProfileRole } from "@/types";

export { ADMIN_ROLES, STAFF_ROLES } from "@/lib/auth/roles";

export class AuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * Verifies the signed-in user and their role on the server. Every server action that
 * reads or writes privileged data must call this first; the backend checks again.
 */
export async function requireRole(roles: ProfileRole[]) {
  const user: SessionUser | null = await getCurrentUser();
  if (!user) throw new AuthorizationError("Please sign in to continue.");
  if (!roles.includes(user.role)) throw new AuthorizationError("You are not authorized to do this.");

  return { user, role: user.role };
}
