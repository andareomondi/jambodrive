"use server";

import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { ApiError, apiFetch } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { ADMIN_ROLES, requireRole } from "@/lib/auth/require-role";
import type {
  WeddingEventRequest,
  WeddingEventRequestStatus,
} from "@/types";

/**
 * Wedding transport enquiries. The Django backend validates, stores and notifies
 * (team and customer). These actions handle sign-in checks and the input shape.
 */

export interface WeddingEventRequestInput {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  eventDate: string;
  budgetMin: number;
  budgetMax: number;
  carCount: number;
  preferredCarTypes: string[];
  colorScheme: string;
  sampleCarIds: string[];
  venue: string;
  notes: string;
}

const WEDDING_CAR_TYPES = [
  "Premium",
  "Executive",
  "Luxury SUV",
  "Classic",
  "Convertible",
  "Vans",
  "Other",
];

/** The backend omits some columns from its customer and staff views. Fill them in. */
type BackendWedding = Omit<WeddingEventRequest, "customer_id" | "checkout_request_id" | "mpesa_receipt_number" | "mpesa_transaction_date" | "mpesa_phone" | "admin_notes" | "updated_at"> & {
  customer?: string | null;
  admin_notes?: string | null;
  updated_at?: string;
};

function toWeddingRequest(r: BackendWedding, customerId?: string | null): WeddingEventRequest {
  return {
    ...r,
    customer_id: customerId ?? r.customer ?? null,
    admin_notes: r.admin_notes ?? null,
    checkout_request_id: null,
    mpesa_receipt_number: null,
    mpesa_transaction_date: null,
    mpesa_phone: null,
    updated_at: r.updated_at ?? r.created_at,
  };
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

export async function createWeddingEventRequest(
  input: WeddingEventRequestInput,
): Promise<ActionResult<{ id: string }>> {
  return runAction("createWeddingEventRequest", async () => {
    const user = await getCurrentUser();
    if (!user) {
      throw new ActionError("unauthenticated", "Sign in to send a wedding transport enquiry. Your answers are saved.");
    }

    const contactName = input.contactName.trim();
    const contactEmail = input.contactEmail.trim().toLowerCase();
    const contactPhone = input.contactPhone.replace(/[^\d+]/g, "");
    const colorScheme = input.colorScheme.trim();
    const venue = input.venue.trim();
    const notes = input.notes.trim();
    const budgetMin = Number(input.budgetMin);
    const budgetMax = Number(input.budgetMax);
    const carCount = Number(input.carCount);
    const eventDate = new Date(`${input.eventDate}T00:00:00`);
    const preferredCarTypes = [...new Set(input.preferredCarTypes)];
    const sampleCarIds = [...new Set(input.sampleCarIds)];

    if (contactName.length < 2 || contactName.length > 120) {
      throw new ActionError("invalid", "Enter your name (2 to 120 characters).");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      throw new ActionError("invalid", "Enter a valid email address.");
    }
    if (!/^\+?\d{9,15}$/.test(contactPhone)) {
      throw new ActionError("invalid", "Enter a valid phone number.");
    }
    if (!input.eventDate || !Number.isFinite(eventDate.getTime()) || eventDate <= new Date()) {
      throw new ActionError("invalid", "Choose a wedding date in the future.");
    }
    if (
      !Number.isSafeInteger(budgetMin) ||
      !Number.isSafeInteger(budgetMax) ||
      budgetMin < 1 ||
      budgetMax < budgetMin
    ) {
      throw new ActionError("invalid", "Enter a valid budget range.");
    }
    if (!Number.isInteger(carCount) || carCount < 1 || carCount > 30) {
      throw new ActionError("invalid", "Choose between 1 and 30 cars.");
    }
    if (
      preferredCarTypes.length < 1 ||
      preferredCarTypes.length > 8 ||
      preferredCarTypes.some((type) => !WEDDING_CAR_TYPES.includes(type))
    ) {
      throw new ActionError("invalid", "Choose at least one valid car type.");
    }
    if (colorScheme.length < 2 || colorScheme.length > 120) {
      throw new ActionError("invalid", "Describe your color scheme (2 to 120 characters).");
    }
    if (sampleCarIds.length > 12) {
      throw new ActionError("invalid", "Select no more than 12 sample cars.");
    }
    if (venue.length > 200 || notes.length > 1500) {
      throw new ActionError("invalid", "Venue or additional notes are too long.");
    }

    try {
      const created = await apiFetch<BackendWedding>("/weddings/", {
        method: "POST",
        auth: true,
        body: {
          contact_name: contactName,
          contact_email: contactEmail,
          contact_phone: contactPhone,
          event_date: input.eventDate,
          budget_min: budgetMin,
          budget_max: budgetMax,
          car_count: carCount,
          preferred_car_types: preferredCarTypes,
          color_scheme: colorScheme,
          sample_car_ids: sampleCarIds,
          venue,
          notes,
        },
      });
      return { id: created.id };
    } catch (err) {
      toActionError(err);
    }
  });
}

export async function getUserWeddingEventRequests(
  customerId: string,
): Promise<WeddingEventRequest[]> {
  const user = await getCurrentUser();
  if (!user || user.id !== customerId) {
    throw new Error("You are not authorized to view these wedding enquiries.");
  }
  try {
    const rows = await apiFetch<BackendWedding[]>("/weddings/mine/", { auth: true });
    return rows.map((r) => toWeddingRequest(r, user.id));
  } catch (err) {
    rethrow(err, "Could not load your wedding enquiries.");
  }
}

export async function getAdminWeddingEventRequests(): Promise<WeddingEventRequest[]> {
  await requireRole(ADMIN_ROLES);
  try {
    const rows = await apiFetch<BackendWedding[]>("/staff/weddings/", { auth: true });
    return rows.map((r) => toWeddingRequest(r));
  } catch (err) {
    rethrow(err, "Could not load wedding enquiries.");
  }
}

export async function markWeddingEventContacted(
  id: string,
  method: "email" | "whatsapp" | "call",
  adminNotes: string,
): Promise<WeddingEventRequest> {
  await requireRole(ADMIN_ROLES);
  const notes = adminNotes.trim();
  if (!id || !["email", "whatsapp", "call"].includes(method)) {
    throw new Error("Choose a valid contact method.");
  }
  if (notes.length > 2000) throw new Error("Admin notes must be 2,000 characters or fewer.");
  try {
    const row = await apiFetch<BackendWedding>(`/staff/weddings/${id}/contacted/`, {
      method: "POST",
      auth: true,
      body: { contact_method: method, admin_notes: notes },
    });
    return toWeddingRequest(row);
  } catch (err) {
    rethrow(err, "This enquiry is no longer awaiting contact.");
  }
}

export async function saveWeddingEventQuote(
  id: string,
  amount: number,
  quoteNotes: string,
  adminNotes: string,
): Promise<WeddingEventRequest> {
  await requireRole(ADMIN_ROLES);
  const quote = Number(amount);
  const message = quoteNotes.trim();
  const notes = adminNotes.trim();
  if (!id || !Number.isSafeInteger(quote) || quote < 1) {
    throw new Error("Enter a valid quote amount in whole Kenyan shillings.");
  }
  if (message.length > 2000 || notes.length > 2000) {
    throw new Error("Quote and admin notes must be 2,000 characters or fewer.");
  }
  try {
    const row = await apiFetch<BackendWedding>(`/staff/weddings/${id}/quote/`, {
      method: "POST",
      auth: true,
      body: { amount: quote, quote_notes: message, admin_notes: notes },
    });
    return toWeddingRequest(row);
  } catch (err) {
    rethrow(err, "Only contacted enquiries or unpaid quotes can be quoted.");
  }
}

export async function cancelWeddingEventEnquiry(
  id: string,
  status: Extract<WeddingEventRequestStatus, "cancelled" | "spam">,
  adminNotes: string,
): Promise<WeddingEventRequest> {
  await requireRole(ADMIN_ROLES);
  const notes = adminNotes.trim();
  if (!id || !["cancelled", "spam"].includes(status)) {
    throw new Error("Choose whether this enquiry is cancelled or spam.");
  }
  if (notes.length > 2000) throw new Error("Admin notes must be 2,000 characters or fewer.");
  try {
    // Notes lock once the enquiry is closed, so save them before closing.
    if (notes) {
      await apiFetch(`/staff/weddings/${id}/notes/`, {
        method: "PATCH",
        auth: true,
        body: { admin_notes: notes },
      });
    }
    const row = await apiFetch<BackendWedding>(`/staff/weddings/${id}/close/`, {
      method: "POST",
      auth: true,
      body: { status },
    });
    return toWeddingRequest(row);
  } catch (err) {
    rethrow(err, "Only new enquiries can be cancelled or marked as spam.");
  }
}

export async function saveWeddingEventAdminNotes(
  id: string,
  adminNotes: string,
): Promise<WeddingEventRequest> {
  await requireRole(ADMIN_ROLES);
  const notes = adminNotes.trim();
  if (!id || notes.length > 2000) {
    throw new Error("Admin notes must be 2,000 characters or fewer.");
  }
  try {
    const row = await apiFetch<BackendWedding>(`/staff/weddings/${id}/notes/`, {
      method: "PATCH",
      auth: true,
      body: { admin_notes: notes },
    });
    return toWeddingRequest(row);
  } catch (err) {
    rethrow(err, "This enquiry is locked or could not be updated.");
  }
}
