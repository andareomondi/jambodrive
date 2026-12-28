"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { revalidatePath } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { requireRole, ADMIN_ROLES } from "@/lib/auth/require-role";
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
    throw new Error("Use a local image path or a valid HTTPS image URL.");
  }
  if (url.protocol !== "https:") {
    throw new Error("Tour images must use a local path or an HTTPS URL.");
  }
  return url.toString();
}

/** Only confirms the caller is staff before a call; the backend checks the role again. */
async function requireTourAdmin() {
  await requireRole(ADMIN_ROLES);
}

/** The backend names a request's tour and customer `tour` and `customer`; the pages read the `_id` names. */
function toTourRequest(row: Record<string, unknown>): TourRequest {
  return {
    ...(row as unknown as TourRequest),
    tour_id: (row.tour as string | null) ?? null,
    customer_id: (row.customer as string | null) ?? null,
  } as TourRequest;
}

function rethrow(err: unknown, fallback: string): never {
  throw new Error(err instanceof ApiError ? err.message : fallback);
}

export async function getAdminTourData(): Promise<{
  tours: Tour[];
  requests: TourRequest[];
}> {
  await requireTourAdmin();
  const [tours, requests] = await Promise.all([
    apiFetch<Tour[]>("/staff/tours/", { auth: true }).catch((err) => rethrow(err, "Could not load tours.")),
    apiFetch<Record<string, unknown>[]>("/staff/tours/requests/", { auth: true }).catch((err) =>
      rethrow(err, "Could not load tour requests."),
    ),
  ]);
  return { tours, requests: requests.map(toTourRequest) };
}

export async function saveTour(input: TourInput): Promise<Tour> {
  await requireTourAdmin();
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
  let tour: Tour;
  try {
    tour = input.id
      ? await apiFetch<Tour>(`/staff/tours/${input.id}/`, { method: "PATCH", body: values, auth: true })
      : await apiFetch<Tour>("/staff/tours/", { method: "POST", body: values, auth: true });
  } catch (err) {
    rethrow(err, "Could not save this tour.");
  }
  revalidatePath("/tours");
  return tour;
}

export async function createTourRequest(
  input: TourRequestInput,
): Promise<ActionResult<{ id: string; emailSent: boolean }>> {
  return runAction("createTourRequest", async () => {
    const user = await getCurrentUser();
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

    // The request is made by slug. Look up the active tour the customer chose.
    const tours = await apiFetch<Tour[]>("/tours/", { revalidate: 300 });
    const tour = tours.find((t) => t.id === input.tourId);
    if (!tour) {
      throw new ActionError("unavailable", "That tour is no longer available. Refresh and choose another.");
    }

    // The backend saves the request and sends the team and customer emails itself.
    const created = await apiFetch<{ id: string }>(`/tours/${tour.slug}/request/`, {
      method: "POST",
      auth: true,
      body: {
        contact_name: name,
        contact_email: email,
        contact_phone: phone,
        travel_date: input.travelDate,
        group_size: groupSize,
        customer_notes: notes,
      },
    }).catch((err) => rethrow(err, "Could not submit your tour request."));

    return { id: created.id, emailSent: true };
  });
}

export async function updateTourRequestDetails(input: {
  id: string;
  itineraryDetails: string;
  adminNotes: string;
  finalAmount: number;
  readyForPayment: boolean;
}): Promise<TourRequest> {
  await requireTourAdmin();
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

  // The backend enforces the status and payment rules and returns the updated request.
  const row = await apiFetch<Record<string, unknown>>(`/staff/tours/requests/${input.id}/details/`, {
    method: "PATCH",
    auth: true,
    body: {
      itinerary_details: itineraryDetails,
      admin_notes: adminNotes,
      final_amount: finalAmount > 0 ? finalAmount : null,
      ready_for_payment: input.readyForPayment,
    },
  }).catch((err) => rethrow(err, "Tour request changed while you were editing it. Refresh and try again."));
  return toTourRequest(row);
}

export async function updateTourRequestStatus(
  id: string,
  status: "contacted" | "declined" | "cancelled",
): Promise<TourRequest> {
  await requireTourAdmin();
  if (!id || !["contacted", "declined", "cancelled"].includes(status)) {
    throw new Error("Choose a valid tour request status.");
  }
  const row = await apiFetch<Record<string, unknown>>(`/staff/tours/requests/${id}/status/`, {
    method: "PATCH",
    auth: true,
    body: { status },
  }).catch((err) => rethrow(err, "This tour request can no longer be updated."));
  return toTourRequest(row);
}
