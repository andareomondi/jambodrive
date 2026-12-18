"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireRole, ADMIN_ROLES } from "@/lib/auth/require-role";
import { sendTourRequestReceived } from "@/lib/email/tours";
import { notifyTeam } from "@/lib/notifications/team-alerts";
import { createClient } from "@/lib/supabase/server";
import type { Tour, TourCategory, TourRequest } from "@/types";

export interface TourInput {
  id?: string;
  slug: string;
  title: string;
  location: string;
  duration: string;
  category: TourCategory;
  description: string;
  highlights: string[];
  imageUrl: string;
  imageAlt: string;
  colorPalette: string[];
  mood: string;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface TourRequestInput {
  tourId: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  travelDate: string;
  groupSize: number;
  customerNotes: string;
}

const TOUR_CATEGORIES: TourCategory[] = ["Safari", "Day trip", "Nature", "Coast"];
const HEX_COLOR = /^#[\da-f]{6}$/i;

function cleanText(value: string) {
  return value.trim();
}

function validateTourImage(value: string) {
  const image = cleanText(value);
  if (image.startsWith("/") && !image.startsWith("//")) return image;

  let url: URL;
  try {
    url = new URL(image);
  } catch {
    throw new Error("Use a local image path or a valid HTTPS Supabase image URL.");
  }
  const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
    : "";
  if (
    url.protocol !== "https:" ||
    url.hostname !== supabaseHost ||
    !url.pathname.startsWith("/storage/v1/object/public/")
  ) {
    throw new Error("Tour images must use a local path or public Supabase Storage URL.");
  }
  return url.toString();
}

async function requireTourAdmin() {
  const { supabase } = await requireRole(ADMIN_ROLES);
  return supabase;
}

export async function getAdminTourData(): Promise<{
  tours: Tour[];
  requests: TourRequest[];
}> {
  const supabase = await requireTourAdmin();
  const [tourResult, requestResult] = await Promise.all([
    supabase.from("tours").select("*").order("sort_order").order("title"),
    supabase.from("tour_requests").select("*").order("created_at", { ascending: false }),
  ]);
  if (tourResult.error) {
    throw new Error(`Could not load tours: ${tourResult.error.message}`);
  }
  if (requestResult.error) {
    throw new Error(`Could not load tour requests: ${requestResult.error.message}`);
  }
  return {
    tours: (tourResult.data ?? []) as Tour[],
    requests: (requestResult.data ?? []) as TourRequest[],
  };
}

export async function saveTour(input: TourInput): Promise<Tour> {
  const supabase = await requireTourAdmin();
  const slug = cleanText(input.slug).toLowerCase();
  const title = cleanText(input.title);
  const location = cleanText(input.location);
  const duration = cleanText(input.duration);
  const description = cleanText(input.description);
  const imageAlt = cleanText(input.imageAlt);
  const mood = cleanText(input.mood);
  const highlights = [...new Set(input.highlights.map(cleanText).filter(Boolean))];
  const colorPalette = input.colorPalette.map((color) => cleanText(color).toUpperCase());
  const imageUrl = validateTourImage(input.imageUrl);
  const sortOrder = Number(input.sortOrder);

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) {
    throw new Error("Use a URL-friendly slug with lowercase letters, numbers, and hyphens.");
  }
  if (!title || title.length > 120 || !location || location.length > 120) {
    throw new Error("Tour title and location are required (120 characters maximum).");
  }
  if (!duration || duration.length > 80 || !mood || mood.length > 60) {
    throw new Error("Add a duration and a short colour palette name.");
  }
  if (!TOUR_CATEGORIES.includes(input.category)) {
    throw new Error("Choose a valid tour category.");
  }
  if (!description || description.length > 1200 || !imageAlt || imageAlt.length > 240) {
    throw new Error("Add a tour description and image description within the length limits.");
  }
  if (highlights.length < 1 || highlights.length > 8 || highlights.some((item) => item.length > 80)) {
    throw new Error("Add between 1 and 8 highlights, each no longer than 80 characters.");
  }
  if (colorPalette.length !== 3 || colorPalette.some((color) => !HEX_COLOR.test(color))) {
    throw new Error("Provide exactly three six-digit hex colours for the tour palette.");
  }
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 10_000) {
    throw new Error("Sort order must be a whole number from 0 to 10,000.");
  }

  const values = {
    slug,
    title,
    location,
    duration,
    category: input.category,
    description,
    highlights,
    image_url: imageUrl,
    image_alt: imageAlt,
    color_palette: colorPalette,
    mood,
    is_featured: Boolean(input.isFeatured),
    is_active: Boolean(input.isActive),
    sort_order: sortOrder,
  };
  const query = input.id
    ? supabase.from("tours").update(values).eq("id", input.id)
    : supabase.from("tours").insert(values);
  const { data, error } = await query.select().single();
  if (error || !data) {
    throw new Error(error?.message ?? "Could not save this tour.");
  }
  revalidatePath("/tours");
  return data as Tour;
}

export async function createTourRequest(
  input: TourRequestInput,
): Promise<ActionResult<{ id: string; emailSent: boolean }>> {
  return runAction("createTourRequest", async () => {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError) throw new Error(`Could not verify your account: ${authError.message}`);
    if (!user) throw new ActionError("unauthenticated", "Sign in to send a tour request. Your answers are saved.");

    const name = cleanText(input.contactName);
    const email = cleanText(input.contactEmail).toLowerCase();
    const phone = input.contactPhone.replace(/[^\d+]/g, "");
    const notes = cleanText(input.customerNotes);
    const groupSize = Number(input.groupSize);
    const travelDate = new Date(`${input.travelDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (name.length < 2 || name.length > 120) {
      throw new ActionError("invalid", "Enter your name (2 to 120 characters).");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new ActionError("invalid", "Enter a valid email address.");
    }
    if (!/^\+?\d{9,15}$/.test(phone)) {
      throw new ActionError("invalid", "Enter a valid phone number.");
    }
    if (!input.travelDate || !Number.isFinite(travelDate.getTime()) || travelDate <= today) {
      throw new ActionError("invalid", "Choose a travel date in the future.");
    }
    if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > 30) {
      throw new ActionError("invalid", "Group size must be between 1 and 30 people.");
    }
    if (notes.length > 1500) {
      throw new ActionError("invalid", "Your trip notes must be 1,500 characters or fewer.");
    }

    const { data: tour, error: tourError } = await supabase
      .from("tours")
      .select("id, title")
      .eq("id", input.tourId)
      .eq("is_active", true)
      .single();
    if (tourError || !tour) {
      throw new ActionError("unavailable", "That tour is no longer available. Refresh and choose another.");
    }

    const id = randomUUID();
    const { error } = await supabase.from("tour_requests").insert({
      id,
      tour_id: tour.id,
      tour_title: tour.title,
      customer_id: user.id,
      contact_name: name,
      contact_email: email,
      contact_phone: phone,
      travel_date: input.travelDate,
      group_size: groupSize,
      customer_notes: notes || null,
    });
    if (error) {
      throw new Error(`Could not submit your tour request: ${error.message}`);
    }

    await notifyTeam({
      key: `tour-request-${id}`,
      subject: `New tour request: ${tour.title}`,
      lines: [
        ["Reference", id.slice(0, 8).toUpperCase()],
        ["Tour", tour.title],
        ["Name", name],
        ["Email", email],
        ["Phone", phone],
        ["Travel date", input.travelDate],
        ["Group size", String(groupSize)],
        ["Notes", notes || "None"],
      ],
    });

    let emailSent = true;
    try {
      await sendTourRequestReceived({
        id,
        title: tour.title,
        name,
        email,
        travelDate: input.travelDate,
        groupSize,
      });
    } catch (emailError) {
      emailSent = false;
      console.error(`[tours] Request ${id} was saved, but acknowledgement email failed:`, emailError);
    }

    return { id, emailSent };
  });
}

export async function updateTourRequestDetails(input: {
  id: string;
  itineraryDetails: string;
  adminNotes: string;
  finalAmount: number;
  readyForPayment: boolean;
}): Promise<TourRequest> {
  const supabase = await requireTourAdmin();
  const itineraryDetails = cleanText(input.itineraryDetails);
  const adminNotes = cleanText(input.adminNotes);
  const finalAmount = Number(input.finalAmount);

  if (!input.id || itineraryDetails.length > 5000 || adminNotes.length > 3000) {
    throw new Error("Tour plan or internal notes exceed the allowed length.");
  }
  if (input.readyForPayment) {
    if (itineraryDetails.length < 10) {
      throw new Error("Add the agreed itinerary details before enabling payment.");
    }
    if (!Number.isSafeInteger(finalAmount) || finalAmount < 1) {
      throw new Error("Enter the agreed final amount in whole Kenyan shillings.");
    }
  } else if (
    finalAmount !== 0 &&
    (!Number.isSafeInteger(finalAmount) || finalAmount < 1)
  ) {
    throw new Error("Enter a valid final amount or leave it at zero.");
  }

  const { data: current, error: lookupError } = await supabase
    .from("tour_requests")
    .select("status, payment_status")
    .eq("id", input.id)
    .single();
  if (lookupError || !current) {
    throw new Error(lookupError?.message ?? "Tour request not found.");
  }
  if (
    ["paid", "declined", "cancelled"].includes(current.status) ||
    current.payment_status === "pending" ||
    current.payment_status === "paid"
  ) {
    throw new Error("This tour request is locked while payment is processing or after it is closed.");
  }
  if (!["new", "contacted", "awaiting_payment"].includes(current.status)) {
    throw new Error("This tour request cannot be updated in its current state.");
  }

  const nextStatus = input.readyForPayment
    ? "awaiting_payment"
    : current.status === "new"
      ? "contacted"
      : current.status;
  const { data, error } = await supabase
    .from("tour_requests")
    .update({
      itinerary_details: itineraryDetails || null,
      admin_notes: adminNotes || null,
      final_amount: input.readyForPayment
        ? finalAmount
        : Number.isSafeInteger(finalAmount) && finalAmount > 0
          ? finalAmount
          : null,
      status: nextStatus,
      payment_failure_reason: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
    .eq("status", current.status)
    .eq("payment_status", current.payment_status)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Tour request changed while you were editing it. Refresh and try again.");
  }
  return data as TourRequest;
}

export async function updateTourRequestStatus(
  id: string,
  status: "contacted" | "declined" | "cancelled",
): Promise<TourRequest> {
  const supabase = await requireTourAdmin();
  if (!id || !["contacted", "declined", "cancelled"].includes(status)) {
    throw new Error("Choose a valid tour request status.");
  }
  const { data, error } = await supabase
    .from("tour_requests")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .in("status", ["new", "contacted", "awaiting_payment"])
    .neq("payment_status", "pending")
    .neq("payment_status", "paid")
    .select()
    .single();
  if (error || !data) {
    throw new Error(error?.message ?? "This tour request can no longer be updated.");
  }
  return data as TourRequest;
}
