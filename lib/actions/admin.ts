"use server";

import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";
import { notifyEvent } from "@/lib/email/parties";
import { ApiError, apiFetch } from "@/lib/api/client";
import { toBooking, type BackendBooking } from "@/lib/services/bookings";
import { getProfiles, toProfile } from "@/lib/services/profile";
import type { SessionUser } from "@/lib/auth/session";
import type { Booking, BookingStatus, Car, Profile, ProfileRole } from "@/types";

/**
 * Admin actions. The Django backend checks each change, enforces the booking status rules,
 * and sends the booking emails. The role-change email is still sent from here, since the
 * backend does not send one.
 */

const BOOKING_STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "completed",
  "cancelled",
  "failed",
];

const PROFILE_ROLES: ProfileRole[] = ["customer", "super_admin", "facilitator"];

function rethrow(err: unknown, fallback: string): never {
  if (err instanceof ApiError) throw new Error(err.message || fallback);
  throw err;
}

// ── Bookings ──────────────────────────────────────────────────────────────────

export async function adminUpdateBookingStatus(
  id: string,
  status: BookingStatus,
): Promise<{ booking: Booking; carId: string | null }> {
  if (!id || !BOOKING_STATUSES.includes(status)) {
    throw new Error("A valid booking and status are required.");
  }
  await requireRole(ADMIN_ROLES);
  try {
    const row = await apiFetch<BackendBooking>(`/staff/bookings/${id}/status/`, {
      method: "PATCH",
      body: { status },
      auth: true,
    });
    const booking = toBooking(row);
    return { booking, carId: booking.car_id };
  } catch (err) {
    rethrow(err, "This status change is not allowed.");
  }
}

export async function adminCreateBooking(bookingData: {
  car_id: string;
  profile_id: string | null;
  pickup_date: string;
  return_date: string;
  pickup_location: string;
  return_location: string;
  total_price: number;
  insurance: boolean;
}): Promise<Booking> {
  await requireRole(ADMIN_ROLES);

  try {
    const row = await apiFetch<BackendBooking>("/staff/bookings/create/", {
      method: "POST",
      auth: true,
      body: {
        car_id: bookingData.car_id,
        customer_id: bookingData.profile_id === "none" ? null : bookingData.profile_id,
        pickup_date: bookingData.pickup_date,
        return_date: bookingData.return_date,
        pickup_location: bookingData.pickup_location,
        return_location: bookingData.return_location,
        total_price: bookingData.total_price,
        insurance: bookingData.insurance,
      },
    });
    return toBooking(row);
  } catch (err) {
    rethrow(err, "The booking could not be created.");
  }
}

// ── Cars ──────────────────────────────────────────────────────────────────────

/** The backend records the change and notifies the partner. */
export async function adminUpdateCarAvailability(
  carId: string,
  available: boolean,
): Promise<void> {
  await requireRole(ADMIN_ROLES);
  await apiFetch(`/staff/cars/${carId}/availability/`, {
    method: "PATCH",
    body: { available },
    auth: true,
  });
}

/** The backend refuses while the car has active bookings and notifies the partner. */
export async function adminDeleteCar(carId: string): Promise<void> {
  await requireRole(ADMIN_ROLES);
  await apiFetch(`/staff/cars/${carId}/`, { method: "DELETE", auth: true });
}

// ── Users ─────────────────────────────────────────────────────────────────────

export async function adminUpdateUserRole(
  userId: string,
  role: ProfileRole,
): Promise<Profile> {
  const { user } = await requireRole(ADMIN_ROLES);

  if (!PROFILE_ROLES.includes(role)) {
    throw new Error("That role does not exist.");
  }
  if (userId === user.id && role !== "super_admin") {
    throw new Error("You cannot remove your own admin access.");
  }

  let updated: SessionUser;
  let profile: Profile;
  try {
    updated = await apiFetch<SessionUser>(`/staff/users/${userId}/role/`, {
      method: "PATCH",
      body: { role },
      auth: true,
    });
    profile = toProfile(updated);
  } catch (err) {
    rethrow(err, "The role could not be changed.");
  }

  const contact = updated.email ? { email: updated.email, name: updated.full_name } : null;
  if (contact) {
    await notifyEvent({
      key: `role-changed:${userId}:${role}`,
      event: "Account role changed",
      subject: "Your account access has changed",
      message: `Your account role is now ${role.replace("_", " ")}.`,
      facts: [["New role", role.replace("_", " ")]],
      customer: contact,
    });
  }
  return profile;
}

// ── Data refresh ──────────────────────────────────────────────────────────────

export async function fetchAdminCars(): Promise<Car[]> {
  await requireRole(ADMIN_ROLES);
  const cars = await apiFetch<Car[]>("/staff/cars/", { auth: true });
  return [...cars].sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchAdminBookings(): Promise<Booking[]> {
  await requireRole(ADMIN_ROLES);
  const rows = await apiFetch<BackendBooking[]>("/staff/bookings/", { auth: true });
  return rows
    .map(toBooking)
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}

export async function fetchAdminProfiles(): Promise<Profile[]> {
  await requireRole(ADMIN_ROLES);
  return getProfiles();
}

/** Cars and customers for the booking form. Cars that are not for hire are left out unless they are the booking's own car. */
export async function fetchBookingFormOptions(
  currentCarId?: string | null,
): Promise<{
  cars: { id: string; name: string; model: string; price: number }[];
  profiles: Pick<Profile, "id" | "full_name" | "email">[];
}> {
  await requireRole(ADMIN_ROLES);
  const [cars, profiles] = await Promise.all([
    apiFetch<(Car & { available: boolean })[]>("/staff/cars/", { auth: true }),
    getProfiles(),
  ]);
  return {
    cars: cars
      .filter((car) => car.available || car.id === currentCarId)
      .map((car) => ({ id: car.id, name: car.name, model: car.model, price: Number(car.price) })),
    profiles: profiles.map((p) => ({ id: p.id, full_name: p.full_name, email: p.email })),
  };
}
