"use server";

import { ApiError, apiFetch } from "@/lib/api/client";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";
import type { Car, CarInsert, CarUpdate } from "@/types";

/**
 * Creates or updates a car through the backend. The backend checks the role again
 * and owns the validation, so this only forwards the payload.
 */
export async function adminUpsertCar(
  payload: CarInsert | (CarUpdate & { id: string }),
): Promise<Car> {
  await requireRole(ADMIN_ROLES);

  try {
    if ("id" in payload && payload.id) {
      const { id, ...updates } = payload as CarUpdate & { id: string };
      return await apiFetch<Car>(`/staff/cars/${id}/`, {
        method: "PATCH",
        body: updates,
        auth: true,
      });
    }
    return await apiFetch<Car>("/staff/cars/", {
      method: "POST",
      body: payload,
      auth: true,
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 403)
      throw new Error("Permission denied. Only admins can manage listings.");
    throw new Error(err instanceof Error ? err.message : "Could not save the car.");
  }
}
