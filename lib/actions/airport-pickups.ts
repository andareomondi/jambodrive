"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { ADMIN_ROLES, STAFF_ROLES, requireRole } from "@/lib/auth/require-role";
import {
  getStaffAirportPickups,
  toAirportPickup,
  type BackendAirportPickup,
} from "@/lib/services/airport-pickups";
import type {
  AirportPickup,
  AirportPickupRate,
  AirportPickupStatus,
  ProfileRole,
} from "@/types";

/**
 * Airport pickups. The Django backend prices the route, checks the arrival time, sends
 * the notifications and enforces the status rules. These actions check sign-in and
 * forward the input.
 */

export interface AirportPickupRequestInput {
  rateId: string;
  arrivalAt: string;
  flightNumber: string;
  passengerCount: number;
  luggageCount: number;
  contactPhone: string;
  customerNotes: string;
}

export interface AirportPickupRateInput {
  id?: string;
  airportCode: string;
  airportName: string;
  destination: string;
  fareAmount: number;
  isActive: boolean;
}

const AIRPORT_PICKUP_STATUSES: AirportPickupStatus[] = [
  "accepted",
  "in_progress",
  "completed",
  "rejected",
  "cancelled",
];

async function requireAirportPickupStaff(roles: ProfileRole[] = STAFF_ROLES) {
  try {
    await requireRole(roles);
  } catch {
    throw new Error("You are not authorized to manage airport pickups.");
  }
}

function toActionError(err: unknown): never {
  if (err instanceof ApiError) {
    throw new ActionError(err.status === 401 ? "unauthenticated" : "invalid", err.message);
  }
  throw err;
}

function rethrow(err: unknown, fallback: string): never {
  if (err instanceof ApiError) throw new Error(err.message || fallback);
  throw err;
}

export async function createAirportPickupRequest(
  input: AirportPickupRequestInput,
): Promise<ActionResult<AirportPickup>> {
  return runAction("createAirportPickupRequest", async () => {
    const user = await getCurrentUser();
    if (!user) throw new ActionError("unauthenticated", "Please sign in to request a pickup.");

    const flightNumber = input.flightNumber.trim().toUpperCase().replace(/\s+/g, "");
    const phone = input.contactPhone.replace(/[^\d+]/g, "");
    const arrivalAt = new Date(input.arrivalAt);
    const passengerCount = Number(input.passengerCount);
    const luggageCount = Number(input.luggageCount);

    if (!input.rateId) throw new ActionError("invalid", "Select an airport and destination.");
    if (!Number.isFinite(arrivalAt.getTime()) || arrivalAt <= new Date()) {
      throw new ActionError("invalid", "Arrival time must be in the future.");
    }
    if (!/^[A-Z0-9-]{2,20}$/.test(flightNumber)) {
      throw new ActionError("invalid", "Enter a valid flight number.");
    }
    if (!/^\+?\d{9,15}$/.test(phone)) {
      throw new ActionError("invalid", "Enter a valid contact phone number.");
    }
    if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 30) {
      throw new ActionError("invalid", "Passenger count must be between 1 and 30.");
    }
    if (!Number.isInteger(luggageCount) || luggageCount < 0 || luggageCount > 50) {
      throw new ActionError("invalid", "Luggage count must be between 0 and 50.");
    }

    try {
      const created = await apiFetch<BackendAirportPickup>("/airport/", {
        method: "POST",
        auth: true,
        body: {
          rate_id: input.rateId,
          arrival_at: arrivalAt.toISOString(),
          flight_number: flightNumber,
          passenger_count: passengerCount,
          luggage_count: luggageCount,
          contact_phone: phone,
          customer_notes: input.customerNotes.trim().slice(0, 1000),
        },
      });
      return toAirportPickup(created, user.id);
    } catch (err) {
      toActionError(err);
    }
  });
}

export async function getAdminAirportPickupData(): Promise<{
  pickups: AirportPickup[];
  rates: AirportPickupRate[];
}> {
  await requireAirportPickupStaff(ADMIN_ROLES);
  try {
    const [pickups, rates] = await Promise.all([
      getStaffAirportPickups(),
      apiFetch<AirportPickupRate[]>("/staff/airport/rates/", { auth: true }),
    ]);
    return { pickups, rates };
  } catch (err) {
    rethrow(err, "Could not load airport pickups.");
  }
}

export async function saveAirportPickupRate(
  input: AirportPickupRateInput,
): Promise<AirportPickupRate> {
  await requireAirportPickupStaff(ADMIN_ROLES);
  const airportCode = input.airportCode.trim().toUpperCase();
  const airportName = input.airportName.trim();
  const destination = input.destination.trim();
  const fareAmount = Number(input.fareAmount);

  if (!/^[A-Z0-9-]{2,12}$/.test(airportCode)) {
    throw new Error("Enter a valid airport code.");
  }
  if (!airportName || airportName.length > 100) {
    throw new Error("Airport name is required and must be under 100 characters.");
  }
  if (!destination || destination.length > 120) {
    throw new Error("Destination is required and must be under 120 characters.");
  }
  if (!Number.isSafeInteger(fareAmount) || fareAmount < 1) {
    throw new Error("Fare must be a positive whole amount in KES.");
  }

  const body = {
    airport_code: airportCode,
    airport_name: airportName,
    destination,
    fare_amount: fareAmount,
    is_active: input.isActive,
  };
  try {
    return input.id
      ? await apiFetch<AirportPickupRate>(`/staff/airport/rates/${input.id}/`, {
          method: "PATCH",
          body,
          auth: true,
        })
      : await apiFetch<AirportPickupRate>("/staff/airport/rates/", {
          method: "POST",
          body,
          auth: true,
        });
  } catch (err) {
    rethrow(err, "Could not save airport pickup rate.");
  }
}

export async function updateAirportPickupStatus(
  pickupId: string,
  status: AirportPickupStatus,
): Promise<void> {
  await requireAirportPickupStaff();
  if (!AIRPORT_PICKUP_STATUSES.includes(status)) {
    throw new Error("Invalid airport pickup status.");
  }
  try {
    await apiFetch(`/staff/airport/${pickupId}/status/`, {
      method: "PATCH",
      body: { status },
      auth: true,
    });
  } catch (err) {
    rethrow(err, "Could not update airport pickup.");
  }
}
