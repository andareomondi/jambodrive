import { apiFetch } from "@/lib/api/client";
import { createClient } from "@/lib/supabase/server";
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

export async function createCar(carData: CarInsert): Promise<Car> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cars")
    .insert([carData])
    .select()
    .single();

  if (error) throw new Error(`createCar: ${error.message}`);
  return data;
}

export async function updateCar(id: string, updates: CarUpdate): Promise<Car> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cars")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`updateCar: ${error.message}`);
  return data;
}

export async function deleteCar(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("cars").delete().eq("id", id);

  if (error) throw new Error(`deleteCar: ${error.message}`);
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
