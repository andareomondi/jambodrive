import { apiFetch } from "@/lib/api/client";
import type { Car, CarInsert, CarUpdate } from "@/types";

const byName = (a: Car, b: Car) => a.name.localeCompare(b.name);

/** Cars customers can rent. Public, cached for 15 minutes. */
export async function getAvailableCars(): Promise<Car[]> {
  try {
    const cars = await apiFetch<Car[]>("/cars/", { revalidate: 900 });
    return [...cars].sort(byName);
  } catch (err) {
    // Public pages degrade to an empty list rather than failing the build or the page.
    console.error(`[cars] getAvailableCars failed: ${(err as Error).message}`);
    return [];
  }
}

/** The public endpoint only returns available cars, so this is the same list. */
export const getCars = getAvailableCars;

/** Every car, including unavailable ones. Staff only; uses the caller's session cookies. */
export async function getAllCarsForStaff(): Promise<Car[]> {
  try {
    const cars = await apiFetch<Car[]>("/staff/cars/", { auth: true });
    return [...cars].sort(byName);
  } catch (err) {
    console.error(`[cars] getAllCarsForStaff failed: ${(err as Error).message}`);
    return [];
  }
}

export async function getCarById(id: string): Promise<Car> {
  return apiFetch<Car>(`/cars/${id}/`, { revalidate: 900 });
}

/** Super admin only. The backend enforces the role and notifies the partner. */
export async function createCar(carData: CarInsert): Promise<Car> {
  return apiFetch<Car>("/staff/cars/", { method: "POST", body: carData, auth: true });
}

/** Super admin only. Sends just the changed fields. */
export async function updateCar(id: string, updates: CarUpdate): Promise<Car> {
  return apiFetch<Car>(`/staff/cars/${id}/`, { method: "PATCH", body: updates, auth: true });
}

/** Super admin only. The backend refuses while the car has active bookings. */
export async function deleteCar(id: string): Promise<void> {
  await apiFetch<void>(`/staff/cars/${id}/`, { method: "DELETE", auth: true });
}

/**
 * IDs of cars already booked (pending or confirmed) for a date range.
 * Returns an empty list on failure: the fleet still shows rather than failing the page.
 */
export async function getUnavailableCarIds(
  from: string,
  to: string,
): Promise<string[]> {
  try {
    const res = await apiFetch<{ unavailable_car_ids: string[] }>(
      `/cars/availability/?pickup=${encodeURIComponent(from)}&return=${encodeURIComponent(to)}`,
    );
    return res.unavailable_car_ids ?? [];
  } catch (err) {
    console.error(`[cars] getUnavailableCarIds failed: ${(err as Error).message}`);
    return [];
  }
}
