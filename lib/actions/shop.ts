"use server";

import { revalidatePath } from "next/cache";
import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { apiFetch, ApiError } from "@/lib/api/client";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthorizationError, requireRole, STAFF_ROLES } from "@/lib/auth/require-role";
import { getShopCartLines } from "@/lib/services/shop";

/**
 * Shop actions. Customers place orders here, and the server prices them from the
 * database, so a browser can never choose a price. Staff manage products,
 * options, orders and returns through their own session, so the staff policies in
 * the database apply as well.
 */

const ORDER_STEPS = ["being_made", "packed", "dispatched", "delivered"] as const;
export type ShopOrderStatus = (typeof ORDER_STEPS)[number];
const STEP_LABELS: Record<ShopOrderStatus, string> = {
  being_made: "Being made",
  packed: "Packed",
  dispatched: "Dispatched",
  delivered: "Delivered or collected",
};
const RETURN_WINDOW_DAYS = 7;
const MAX_QUANTITY = 10;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface CartLineInput {
  optionId: string;
  quantity: number;
}

export interface PlaceOrderInput {
  lines: CartLineInput[];
  deliveryMethod: "pickup" | "courier";
  recipientName: string;
  recipientPhone: string;
  deliveryTown?: string;
  deliveryAddress?: string;
}

export interface ShopOptionInput {
  id?: string;
  kind: "size" | "colour";
  label: string;
  price: number;
  active: boolean;
}

export interface ShopProductInput {
  id?: string;
  name: string;
  slug: string;
  description: string;
  photoUrl: string | null;
  /** Extra gallery photos after the cover, in order. */
  photos?: string[];
  leadTimeDays: number;
  category?: string | null;
  active: boolean;
  options: ShopOptionInput[];
}

function invalid(message: string): never {
  throw new ActionError("invalid", message);
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function toWholeShillings(value: unknown, label: string): number {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 10_000_000) {
    invalid(`${label} must be a whole number of shillings.`);
  }
  return number;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Staff check that reports a clear message instead of Next's generic error. */
async function staff() {
  try {
    await requireRole(STAFF_ROLES);
  } catch (error) {
    const message = error instanceof AuthorizationError ? error.message : "You are not authorized to do this.";
    throw new ActionError("unauthenticated", message);
  }
}

async function customer() {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("unauthenticated", "Sign in to continue. Your order is saved.");
  return { user };
}

/** Turns a backend error into the message the page shows. */
function backendError(err: unknown, fallback: string): never {
  if (err instanceof ApiError) throw new ActionError("invalid", err.message);
  throw new Error(fallback);
}

function revalidateShop() {
  revalidatePath("/shop", "layout");
}

/** Customer places an order for everything in their cart. The backend prices every line. */
export async function placeShopOrder(input: PlaceOrderInput): Promise<ActionResult<{ orderId: string; total: number }>> {
  return runAction("placeShopOrder", async () => {
    await customer();

    const rawLines = Array.isArray(input.lines) ? input.lines : [];
    const merged = new Map<string, number>();
    for (const line of rawLines) {
      const quantity = Number(line.quantity);
      if (!line.optionId || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
        invalid(`Choose between 1 and ${MAX_QUANTITY} of each item.`);
      }
      merged.set(line.optionId, Math.min(MAX_QUANTITY, (merged.get(line.optionId) ?? 0) + quantity));
    }
    if (merged.size === 0) invalid("Your cart is empty.");
    if (merged.size > 30) invalid("Please order up to 30 different items at a time.");

    const recipientName = cleanText(input.recipientName, 120);
    const recipientPhone = cleanText(input.recipientPhone, 20);
    if (recipientName.length < 2) invalid("Enter the name the order is for.");
    if (recipientPhone.replace(/\D/g, "").length < 9) invalid("Enter a phone number we can call about the order.");

    const deliveryMethod = input.deliveryMethod;
    if (deliveryMethod !== "pickup" && deliveryMethod !== "courier") invalid("Choose pickup or courier delivery.");

    const town = cleanText(input.deliveryTown, 120);
    const address = cleanText(input.deliveryAddress, 300);
    if (deliveryMethod === "courier" && (!town || !address)) {
      invalid("Enter the town and delivery address for courier delivery.");
    }

    const order = await apiFetch<{ id: string; total_amount: string | number }>("/shop/orders/", {
      method: "POST",
      auth: true,
      body: {
        lines: [...merged.entries()].map(([option_id, quantity]) => ({ option_id, quantity })),
        recipient_name: recipientName,
        recipient_phone: recipientPhone,
        delivery_method: deliveryMethod,
        delivery_town: deliveryMethod === "courier" ? town : "",
        delivery_address: deliveryMethod === "courier" ? address : "",
      },
    }).catch((err) => backendError(err, "Could not place your order. Please try again."));

    revalidateShop();
    return { orderId: order.id, total: Number(order.total_amount) };
  });
}

/** Current prices and names for the shopper's cart, read from the backend. */
export async function loadShopCartLines(optionIds: string[]) {
  const ids = [...new Set(optionIds)].filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 30);
  return getShopCartLines(ids);
}

/** Customer asks for a return of a faulty item. The backend checks the order and the 7-day window. */
export async function requestShopReturn(orderId: string, reason: string): Promise<ActionResult<true>> {
  return runAction("requestShopReturn", async () => {
    await customer();
    const message = cleanText(reason, 1000);
    if (message.length < 10) invalid("Tell us what is wrong with the item (at least a sentence).");

    await apiFetch(`/shop/orders/${orderId}/return/`, { method: "POST", auth: true, body: { reason: message } })
      .catch((err) => backendError(err, "Could not send your return request."));
    revalidateShop();
    return true as const;
  });
}

export async function saveShopProduct(input: ShopProductInput): Promise<ActionResult<{ id: string }>> {
  return runAction("saveShopProduct", async () => {
    await staff();

    const name = cleanText(input.name, 160);
    if (!name) invalid("Give the product a name.");
    const slug = (cleanText(input.slug, 80) || slugify(name)).toLowerCase();
    if (!SLUG_PATTERN.test(slug)) invalid("The web address can only use lowercase letters, numbers and hyphens.");
    const leadTime = Number(input.leadTimeDays);
    if (!Number.isInteger(leadTime) || leadTime < 1 || leadTime > 90) {
      invalid("Lead time must be between 1 and 90 days.");
    }
    const cleanOptions = (input.options ?? []).map((option) => {
      const label = cleanText(option.label, 60);
      if (!label) invalid("Every option needs a label, such as M or Red.");
      if (option.kind !== "size" && option.kind !== "colour") invalid("Options are either sizes or colours.");
      return {
        id: option.id,
        kind: option.kind,
        label,
        price: toWholeShillings(option.price, `The price for ${label}`),
        active: Boolean(option.active),
      };
    });
    if (cleanOptions.filter((option) => option.active).length === 0) {
      invalid("Add at least one option that customers can buy.");
    }

    // The backend updates options in place and switches off removed ones, so old orders stay readable.
    const payload = {
      slug,
      name,
      description: cleanText(input.description, 4000),
      photo_url: input.photoUrl || null,
      photos: [...new Set((input.photos ?? []).filter((url) => typeof url === "string" && url.length < 600))].slice(0, 7),
      lead_time_days: leadTime,
      category: cleanText(input.category ?? "", 60) || null,
      active: Boolean(input.active),
      options: cleanOptions.map((option, index) => ({ ...option, sort_order: index })),
    };
    const product = await (input.id
      ? apiFetch<{ id: string }>(`/staff/shop/products/${input.id}/`, { method: "PATCH", body: payload, auth: true })
      : apiFetch<{ id: string }>("/staff/shop/products/", { method: "POST", body: payload, auth: true })
    ).catch((err) => backendError(err, "Could not save the product."));

    revalidateShop();
    return { id: product.id };
  });
}

export async function setShopOrderStep(
  orderId: string,
  status: ShopOrderStatus,
  trackingNumber?: string,
): Promise<ActionResult<true>> {
  return runAction("setShopOrderStep", async () => {
    await staff();
    if (!ORDER_STEPS.includes(status)) invalid("Choose a valid order step.");
    const tracking = cleanText(trackingNumber, 60);
    await apiFetch(`/staff/shop/orders/${orderId}/step/`, {
      method: "PATCH",
      auth: true,
      body: { status, tracking_number: tracking },
    }).catch((err) => backendError(err, "Could not update the order."));
    revalidateShop();
    return true as const;
  });
}

export async function resolveShopReturn(
  orderId: string,
  resolution: "refund" | "exchange" | "declined",
): Promise<ActionResult<true>> {
  return runAction("resolveShopReturn", async () => {
    await staff();
    if (!["refund", "exchange", "declined"].includes(resolution)) invalid("Choose refund, exchange or declined.");
    await apiFetch(`/staff/shop/orders/${orderId}/return/`, {
      method: "POST",
      auth: true,
      body: { resolution },
    }).catch((err) => backendError(err, "Could not close the return."));
    revalidateShop();
    return true as const;
  });
}

export async function saveShopSettings(input: { courierFee: number; pickupAddress: string }): Promise<ActionResult<true>> {
  return runAction("saveShopSettings", async () => {
    await staff();
    const courierFee = toWholeShillings(input.courierFee, "The courier fee");
    await apiFetch("/staff/shop/settings/", {
      method: "PATCH",
      auth: true,
      body: { courier_fee: courierFee, pickup_address: cleanText(input.pickupAddress, 300) || null },
    }).catch((err) => backendError(err, "Could not save the shop settings."));
    revalidateShop();
    return true as const;
  });
}
