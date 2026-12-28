"use server";

import { revalidatePath } from "next/cache";
import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";
import { getMyPartnerState } from "@/lib/services/partner";
import { validateCar, validatePersonal, type CarInput, type PersonalInput } from "@/lib/partner/validation";
import type { PartnerApplication, PartnerCarSubmission, PartnerState } from "@/lib/partner/types";

/**
 * Partner application actions. The Django backend checks every step, keeps the record
 * and sends the submitted and decision emails. These actions check sign-in and shape
 * the input. They do not email anyone.
 */

const MAX_PHOTOS_PER_CAR = 30;

function toActionError(err: unknown): never {
  if (err instanceof ApiError) {
    throw new ActionError(err.status === 401 ? "unauthenticated" : "invalid", err.message);
  }
  throw err;
}

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("unauthenticated", "Please sign in to become a partner.");
  return user;
}

/** Only a draft can still be changed. The backend enforces this too. */
async function loadOpenDraft(): Promise<PartnerState> {
  const state = await getMyPartnerState();
  if (state.application?.status === "submitted") {
    throw new ActionError("invalid", "Your request is already with our team. You can't change it now.");
  }
  return state;
}

async function openApplication(): Promise<PartnerApplication> {
  const state = await loadOpenDraft();
  if (!state.application) throw new ActionError("invalid", "Start with your personal details first.");
  return state.application;
}

function assertCarPosition(position: number, carCount: number | null) {
  if (!Number.isInteger(position) || position < 1 || position > (carCount ?? 0)) {
    throw new ActionError("invalid", "That car is not part of this application.");
  }
}

/** Loads the signed-in partner's application and cars. Used when the wizard opens. */
export async function loadPartnerState(): Promise<ActionResult<PartnerState>> {
  return runAction("partner:load", async () => {
    await requireUser();
    return getMyPartnerState();
  });
}

/** Step 1. Creates or updates the draft. The backend trims car slots if the count went down. */
export async function savePartnerPersonal(input: PersonalInput): Promise<ActionResult<PartnerState>> {
  return runAction("partner:personal", async () => {
    await requireUser();
    const checked = validatePersonal(input);
    if (!checked.ok) throw new ActionError("invalid", checked.message);
    const value = checked.value;

    await loadOpenDraft();
    try {
      await apiFetch("/partner/application/personal/", {
        method: "PUT",
        auth: true,
        body: {
          first_name: value.firstName,
          last_name: value.lastName,
          date_of_birth: value.dateOfBirth,
          phone: value.phone,
          car_count: value.carCount,
        },
      });
    } catch (err) {
      toActionError(err);
    }

    revalidatePath("/dashboard/partner");
    revalidatePath("/dashboard/partner/apply");
    return getMyPartnerState();
  });
}

/** Step 2. Saves one car's details. Its photos are saved separately by savePartnerCarPhotos. */
export async function savePartnerCar(position: number, input: CarInput): Promise<ActionResult<PartnerCarSubmission[]>> {
  return runAction("partner:car", async () => {
    await requireUser();
    const application = await openApplication();
    assertCarPosition(position, application.car_count);
    const checked = validateCar(input);
    if (!checked.ok) throw new ActionError("invalid", checked.message);
    const value = checked.value;

    try {
      await apiFetch(`/partner/application/cars/${position}/`, {
        method: "PUT",
        auth: true,
        body: {
          manufacturer: value.manufacturer,
          model: value.model,
          year: value.year,
          type: value.type,
          transmission: value.transmission,
          fuel: value.fuel,
          seats: value.seats,
          payout_per_day: value.payoutPerDay,
          fuel_consumption: value.fuelConsumption || "",
          description: value.description || "",
          features: value.features,
        },
      });
    } catch (err) {
      toActionError(err);
    }

    revalidatePath("/dashboard/partner/apply");
    return (await getMyPartnerState()).cars;
  });
}

/** Presigns one photo upload for a car. The file goes straight to storage with the returned link. */
export async function presignPartnerCarPhoto(
  position: number,
  contentType: string,
  size: number,
): Promise<ActionResult<{ key: string; upload_url: string }>> {
  return runAction("partner:photo-presign", async () => {
    await requireUser();
    const application = await openApplication();
    assertCarPosition(position, application.car_count);
    try {
      return await apiFetch<{ key: string; upload_url: string }>(
        `/partner/application/cars/${position}/photos/presign/`,
        { method: "POST", auth: true, body: { content_type: contentType, size } },
      );
    } catch (err) {
      toActionError(err);
    }
  });
}

/** Stores the full photo list for one car, as storage keys returned by the upload step. */
export async function savePartnerCarPhotos(position: number, keys: string[]): Promise<ActionResult<PartnerCarSubmission[]>> {
  return runAction("partner:photos", async () => {
    await requireUser();
    const application = await openApplication();
    assertCarPosition(position, application.car_count);
    if (keys.length > MAX_PHOTOS_PER_CAR) throw new ActionError("invalid", `Up to ${MAX_PHOTOS_PER_CAR} photos per car.`);

    try {
      await apiFetch(`/partner/application/cars/${position}/photos/`, {
        method: "PUT",
        auth: true,
        body: { keys },
      });
    } catch (err) {
      toActionError(err);
    }
    revalidatePath("/dashboard/partner/apply");
    return (await getMyPartnerState()).cars;
  });
}

/** Moves the wizard to a step, so a returning partner lands where they left off. */
export async function setPartnerStep(step: 1 | 2 | 3): Promise<ActionResult<null>> {
  return runAction("partner:step", async () => {
    await requireUser();
    await openApplication();
    try {
      await apiFetch(`/partner/application/step/${step}/`, { method: "PUT", auth: true });
    } catch (err) {
      toActionError(err);
    }
    return null;
  });
}

/** Step 3. Records the agreement and submits. The backend checks every requirement and sends the emails. */
export async function submitPartnerApplication(agreed: boolean): Promise<ActionResult<{ reference: string }>> {
  return runAction("partner:submit", async () => {
    if (!agreed) throw new ActionError("invalid", "Tick the box to submit your request for review.");
    await requireUser();
    const application = await openApplication();
    try {
      await apiFetch("/partner/application/submit/", { method: "POST", auth: true, body: { agreed: true } });
    } catch (err) {
      toActionError(err);
    }

    revalidatePath("/dashboard/partner");
    revalidatePath("/dashboard/partner/apply");
    return { reference: application.id.slice(0, 8).toUpperCase() };
  });
}

interface StaffApplicationRow extends PartnerApplication {
  cars: (Omit<PartnerCarSubmission, "payout_per_day"> & { payout_per_day: string | number | null })[];
}

/** Admin: every application with its cars, newest first. Super admins only. */
export async function getAdminPartnerApplications(): Promise<
  ActionResult<Array<PartnerApplication & { cars: PartnerCarSubmission[] }>>
> {
  return runAction("partner:admin-list", async () => {
    await requireRole(ADMIN_ROLES);
    try {
      const rows = await apiFetch<StaffApplicationRow[]>("/staff/partners/applications/", { auth: true });
      return rows.map(({ cars, ...application }) => ({
        ...application,
        cars: [...cars]
          .map((car) => ({ ...car, payout_per_day: car.payout_per_day == null ? null : Number(car.payout_per_day) }))
          .sort((a, b) => a.position - b.position),
      }));
    } catch (err) {
      toActionError(err);
    }
  });
}

/**
 * Admin: approve or reject a submitted application. Approval creates the rentable cars on the
 * backend, using the rental price per car (default: the partner's payout). The backend sends the decision email.
 */
export async function reviewPartnerApplication(input: {
  applicationId: string;
  decision: "approve" | "reject";
  prices: Record<string, number>;
  notes: string;
}): Promise<ActionResult<{ carsListed: number }>> {
  return runAction("partner:review", async () => {
    await requireRole(ADMIN_ROLES);
    const notes = input.notes.trim();
    try {
      if (input.decision === "approve") {
        const res = await apiFetch<{ cars_listed: number }>(
          `/staff/partners/applications/${input.applicationId}/approve/`,
          { method: "POST", auth: true, body: { prices: input.prices } },
        );
        revalidatePath("/dashboard/admin");
        revalidatePath("/dashboard/partner");
        revalidatePath("/cars");
        return { carsListed: Number(res.cars_listed ?? 0) };
      }
      await apiFetch(`/staff/partners/applications/${input.applicationId}/reject/`, {
        method: "POST",
        auth: true,
        body: { notes },
      });
      revalidatePath("/dashboard/admin");
      revalidatePath("/dashboard/partner");
      return { carsListed: 0 };
    } catch (err) {
      toActionError(err);
    }
  });
}
