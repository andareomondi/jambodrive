"use server";

import { revalidatePath } from "next/cache";
import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";
import { sendPartnerBookingNotice, sendPartnerDecisionEmail, sendPartnerSubmittedEmails } from "@/lib/email/partner";
import { createAdminClient } from "@/lib/payments-admin";
import {
  getApplicationCars,
  getMyPartnerState,
} from "@/lib/services/partner";
import {
  isCarPhotoUrl,
  validateCar,
  validatePersonal,
  type CarInput,
  type PersonalInput,
} from "@/lib/partner/validation";
import type { PartnerApplication, PartnerCarSubmission, PartnerState } from "@/lib/partner/types";
import { createClient } from "@/lib/supabase/server";

const MAX_PHOTOS_PER_CAR = 30;

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new ActionError("unauthenticated", "Please sign in to become a partner.");
  return { supabase, user };
}

/** Maps a database error to a message a partner can act on. */
function dbError(error: { code?: string; message: string }): ActionError {
  if (error.code === "42501") return new ActionError("unavailable", "This application can no longer be changed.");
  return new ActionError("invalid", error.message.replace(/^ERROR:\s*/, ""));
}

async function loadOpenDraft(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const state = await getMyPartnerState(supabase, userId);
  if (state.application?.status === "submitted") {
    throw new ActionError("invalid", "Your request is already with our team. You can't change it now.");
  }
  return state;
}

/** Loads the signed-in partner's application and cars. Used when the wizard opens. */
export async function loadPartnerState(): Promise<ActionResult<PartnerState>> {
  return runAction("partner:load", async () => {
    const { supabase, user } = await requireUser();
    return getMyPartnerState(supabase, user.id);
  });
}

/** Step 1. Creates or updates the draft and trims car slots if the car count went down. */
export async function savePartnerPersonal(input: PersonalInput): Promise<ActionResult<PartnerState>> {
  return runAction("partner:personal", async () => {
    const { supabase, user } = await requireUser();
    const checked = validatePersonal(input);
    if (!checked.ok) throw new ActionError("invalid", checked.message);
    const value = checked.value;

    const state = await loadOpenDraft(supabase, user.id);
    const row = {
      first_name: value.firstName,
      last_name: value.lastName,
      date_of_birth: value.dateOfBirth,
      phone: value.phone,
      email: user.email ?? null,
      car_count: value.carCount,
      current_step: 2,
      updated_at: new Date().toISOString(),
    };

    if (state.application) {
      const { error } = await supabase.from("partner_applications").update(row).eq("id", state.application.id);
      if (error) throw dbError(error);
      const { error: trimError } = await supabase
        .from("partner_car_submissions")
        .delete()
        .eq("application_id", state.application.id)
        .gt("position", value.carCount);
      if (trimError) throw dbError(trimError);
    } else {
      const { error } = await supabase.from("partner_applications").insert({ ...row, profile_id: user.id, status: "draft" });
      if (error) throw dbError(error);
    }

    revalidatePath("/dashboard/partner");
    revalidatePath("/dashboard/partner/apply");
    return getMyPartnerState(supabase, user.id);
  });
}

async function openApplicationId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const state = await loadOpenDraft(supabase, userId);
  if (!state.application) throw new ActionError("invalid", "Start with your personal details first.");
  return { application: state.application as PartnerApplication };
}

/** Step 2. Saves one car's details. Its photos are saved separately by saveCarPhotos. */
export async function savePartnerCar(position: number, input: CarInput): Promise<ActionResult<PartnerCarSubmission[]>> {
  return runAction("partner:car", async () => {
    const { supabase, user } = await requireUser();
    const { application } = await openApplicationId(supabase, user.id);
    if (!Number.isInteger(position) || position < 1 || position > (application.car_count ?? 0)) {
      throw new ActionError("invalid", "That car is not part of this application.");
    }
    const checked = validateCar(input);
    if (!checked.ok) throw new ActionError("invalid", checked.message);
    const value = checked.value;

    const { error } = await supabase.from("partner_car_submissions").upsert(
      {
        application_id: application.id,
        position,
        manufacturer: value.manufacturer,
        model: value.model,
        year: value.year,
        type: value.type,
        transmission: value.transmission,
        fuel: value.fuel,
        seats: value.seats,
        payout_per_day: value.payoutPerDay,
        fuel_consumption: value.fuelConsumption || null,
        description: value.description || null,
        features: value.features,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "application_id,position" },
    );
    if (error) throw dbError(error);

    await supabase.from("partner_applications").update({ current_step: 2, updated_at: new Date().toISOString() }).eq("id", application.id);
    revalidatePath("/dashboard/partner/apply");
    return getApplicationCars(supabase, application.id);
  });
}

/** Step 2. Stores the full photo list for one car. Only links to our own storage are accepted. */
export async function savePartnerCarPhotos(position: number, urls: string[]): Promise<ActionResult<PartnerCarSubmission[]>> {
  return runAction("partner:photos", async () => {
    const { supabase, user } = await requireUser();
    const { application } = await openApplicationId(supabase, user.id);
    if (!Number.isInteger(position) || position < 1 || position > (application.car_count ?? 0)) {
      throw new ActionError("invalid", "That car is not part of this application.");
    }
    if (urls.length > MAX_PHOTOS_PER_CAR) throw new ActionError("invalid", `Up to ${MAX_PHOTOS_PER_CAR} photos per car.`);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    if (!urls.every((url) => isCarPhotoUrl(url, supabaseUrl))) {
      throw new ActionError("invalid", "One of the photos did not upload correctly. Try again.");
    }

    const { error } = await supabase.from("partner_car_submissions").upsert(
      { application_id: application.id, position, images: urls, updated_at: new Date().toISOString() },
      { onConflict: "application_id,position" },
    );
    if (error) throw dbError(error);
    revalidatePath("/dashboard/partner/apply");
    return getApplicationCars(supabase, application.id);
  });
}

/** Moves the wizard to a step, so a returning partner lands where they left off. */
export async function setPartnerStep(step: 1 | 2 | 3): Promise<ActionResult<null>> {
  return runAction("partner:step", async () => {
    const { supabase, user } = await requireUser();
    const { application } = await openApplicationId(supabase, user.id);
    const { error } = await supabase
      .from("partner_applications")
      .update({ current_step: step, updated_at: new Date().toISOString() })
      .eq("id", application.id);
    if (error) throw dbError(error);
    return null;
  });
}

/** Step 3. Records the agreement and submits. The database checks every requirement. */
export async function submitPartnerApplication(agreed: boolean): Promise<ActionResult<{ reference: string }>> {
  return runAction("partner:submit", async () => {
    if (!agreed) throw new ActionError("invalid", "Tick the box to submit your request for review.");
    const { supabase, user } = await requireUser();
    const { application } = await openApplicationId(supabase, user.id);

    const { error: agreeError } = await supabase
      .from("partner_applications")
      .update({ agreed_to_review: true, updated_at: new Date().toISOString() })
      .eq("id", application.id);
    if (agreeError) throw dbError(agreeError);

    const { error } = await supabase.rpc("submit_partner_application", { p_application_id: application.id });
    if (error) throw dbError(error);

    const cars = await getApplicationCars(supabase, application.id);
    await sendPartnerSubmittedEmails({
      applicationId: application.id,
      firstName: application.first_name ?? "",
      email: application.email ?? user.email ?? "",
      cars: cars.map((car) => ({
        manufacturer: car.manufacturer ?? "",
        model: car.model ?? "",
        year: car.year ?? 0,
        payoutPerDay: car.payout_per_day ?? 0,
      })),
    });

    revalidatePath("/dashboard/partner");
    revalidatePath("/dashboard/partner/apply");
    return { reference: application.id.slice(0, 8).toUpperCase() };
  });
}

/** Admin: every application with its cars, newest first. Super admins only. */
export async function getAdminPartnerApplications(): Promise<
  ActionResult<Array<PartnerApplication & { cars: PartnerCarSubmission[] }>>
> {
  return runAction("partner:admin-list", async () => {
    const { supabase } = await requireRole(ADMIN_ROLES);
    const { data, error } = await supabase
      .from("partner_applications")
      .select("*, partner_car_submissions(*)")
      .neq("status", "draft")
      .order("submitted_at", { ascending: false, nullsFirst: false });
    if (error) throw dbError(error);
    return (data ?? []).map((row) => {
      const { partner_car_submissions, ...application } = row as PartnerApplication & {
        partner_car_submissions: PartnerCarSubmission[];
      };
      return {
        ...application,
        cars: [...partner_car_submissions].sort((a, b) => a.position - b.position),
      };
    });
  });
}

/**
 * Admin: approve or reject a submitted application. Approval creates the rentable cars in the
 * database, using the rental price per car (default: the partner's payout).
 */
export async function reviewPartnerApplication(input: {
  applicationId: string;
  decision: "approve" | "reject";
  prices: Record<string, number>;
  notes: string;
}): Promise<ActionResult<{ carsListed: number }>> {
  return runAction("partner:review", async () => {
    const { supabase } = await requireRole(ADMIN_ROLES);

    const { data: application, error: readError } = await supabase
      .from("partner_applications")
      .select("id, first_name, email, profile_id")
      .eq("id", input.applicationId)
      .single();
    if (readError || !application) throw new ActionError("invalid", "Application not found.");

    const { data: carsListed, error } = await supabase.rpc("review_partner_application", {
      p_application_id: input.applicationId,
      p_decision: input.decision,
      p_prices: input.prices,
      p_notes: input.notes.trim() || null,
    });
    if (error) throw dbError(error);

    const decision = input.decision === "approve" ? "approved" : "rejected";
    await sendPartnerDecisionEmail({
      applicationId: input.applicationId,
      firstName: application.first_name ?? "",
      email: application.email ?? "",
      decision,
      notes: input.notes.trim() || null,
    });

    revalidatePath("/dashboard/admin");
    revalidatePath("/dashboard/partner");
    revalidatePath("/cars");
    return { carsListed: Number(carsListed ?? 0) };
  });
}

/**
 * Emails the partner that their car has been booked, for both pay-now and pay-later bookings.
 * The caller must own the booking. The partner's email is read on the server with the admin
 * client and is never returned to the browser. Renter details are not included in the email.
 */
export async function notifyPartnerOfBooking(bookingId: string): Promise<ActionResult<null>> {
  return runAction("partner:booking-notice", async () => {
    const { supabase, user } = await requireUser();

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, car_id, profile_id, pickup_date, return_date, pickup_location, return_location, days, notes")
      .eq("id", bookingId)
      .single();
    if (bookingError || !booking || booking.profile_id !== user.id || !booking.car_id) return null;

    const admin = createAdminClient();
    const { data: car } = await admin
      .from("cars")
      .select("name, model, partner_id, partner_payout_per_day")
      .eq("id", booking.car_id)
      .single();
    if (!car?.partner_id) return null;

    const { data: partner } = await admin
      .from("profiles")
      .select("full_name, email")
      .eq("id", car.partner_id)
      .single();
    if (!partner?.email) {
      console.error(`[partner] booking ${bookingId}: partner has no email on file`);
      return null;
    }

    await sendPartnerBookingNotice({
      bookingId,
      partnerName: partner.full_name ?? "",
      partnerEmail: partner.email,
      carName: `${car.name} ${car.model}`.trim(),
      payoutPerDay: Number(car.partner_payout_per_day ?? 0),
      pickupDate: booking.pickup_date,
      returnDate: booking.return_date,
      pickupLocation: booking.pickup_location,
      returnLocation: booking.return_location,
      days: booking.days ?? 1,
      paymentMode: (booking.notes ?? "").startsWith("Mode: Pay Now") ? "Pay now" : "Pay later (in person)",
    });
    return null;
  });
}
