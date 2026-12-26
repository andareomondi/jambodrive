"use server";

import { notifyEvent } from "@/lib/email/parties";
import { profileContact } from "@/lib/email/contact";
import { revalidatePath } from "next/cache";
import { ActionError, runAction, type ActionResult } from "@/lib/actions/outcome";
import { AuthorizationError, requireRole, STAFF_ROLES } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/payments-admin";
import { createClient } from "@/lib/supabase/server";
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
    return await requireRole(STAFF_ROLES);
  } catch (error) {
    const message = error instanceof AuthorizationError ? error.message : "You are not authorized to do this.";
    throw new ActionError("unauthenticated", message);
  }
}

async function customer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new ActionError("unauthenticated", "Sign in to continue. Your order is saved.");
  return { supabase, user };
}

function revalidateShop() {
  revalidatePath("/shop", "layout");
}

/** Customer places an order for everything in their cart. The server prices every line from the database. */
export async function placeShopOrder(input: PlaceOrderInput): Promise<ActionResult<{ orderId: string; total: number }>> {
  return runAction("placeShopOrder", async () => {
    const { user } = await customer();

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

    const admin = createAdminClient();
    const optionIds = [...merged.keys()];

    const { data: options, error: optionsError } = await admin
      .from("shop_product_options")
      .select("id, label, price, active, product:shop_products(id, name, lead_time_days, active)")
      .in("id", optionIds);
    if (optionsError) throw optionsError;

    const byId = new Map((options ?? []).map((option) => [option.id as string, option]));
    const items = optionIds.map((optionId) => {
      const option = byId.get(optionId);
      const product = option?.product as unknown as
        | { id: string; name: string; lead_time_days: number; active: boolean }
        | null;
      if (!option || !option.active || !product || !product.active) {
        invalid("An item in your cart is no longer available. Remove it and try again.");
      }
      const quantity = merged.get(optionId) ?? 1;
      return {
        product_id: product.id,
        option_id: option.id as string,
        product_name: product.name,
        option_label: option.label as string,
        quantity,
        unit_price: Number(option.price),
        lead_time_days: product.lead_time_days,
      };
    });

    const { data: settings } = await admin.from("shop_settings").select("courier_fee").eq("id", 1).maybeSingle();
    const courierFee = settings?.courier_fee ?? 500;
    const deliveryFee = deliveryMethod === "courier" ? courierFee : 0;

    const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
    const total = subtotal + deliveryFee;
    const leadTime = Math.max(...items.map((item) => item.lead_time_days));

    const { data: order, error: insertError } = await admin
      .from("shop_orders")
      .insert({
        customer_id: user.id,
        subtotal,
        delivery_method: deliveryMethod,
        delivery_fee: deliveryFee,
        total_amount: total,
        recipient_name: recipientName,
        recipient_phone: recipientPhone,
        delivery_town: deliveryMethod === "courier" ? town : null,
        delivery_address: deliveryMethod === "courier" ? address : null,
        lead_time_days: leadTime,
        status: "being_made",
        payment_status: "pending",
      })
      .select("id")
      .single();

    if (insertError || !order) throw insertError ?? new Error("Order insert returned no row");

    const { error: itemsError } = await admin.from("shop_order_items").insert(
      items.map((item) => ({
        product_id: item.product_id,
        option_id: item.option_id,
        product_name: item.product_name,
        option_label: item.option_label,
        quantity: item.quantity,
        unit_price: item.unit_price,
        order_id: order.id,
      })),
    );
    if (itemsError) {
      await admin.from("shop_orders").delete().eq("id", order.id);
      throw itemsError;
    }

    await admin.from("shop_order_events").insert({
      order_id: order.id,
      event: "Order placed. Waiting for payment.",
      actor_id: user.id,
    });

    revalidateShop();
    await notifyEvent({
      key: `shop-order:${order.id}`,
      event: "Shop order placed",
      subject: "We received your order",
      message: "Thank you for your order. We will update you as it moves forward.",
      facts: [
        ["Total", `KSh ${Math.round(total).toLocaleString("en-KE")}`],
        ["Delivery", deliveryMethod],
        ["Status", "Being made"],
      ],
      customer: await profileContact(user.id),
    });
    return { orderId: order.id as string, total };
  });
}

/** Current prices and names for the shopper's cart, read on the server. */
export async function loadShopCartLines(optionIds: string[]) {
  const ids = [...new Set(optionIds)].filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 30);
  return getShopCartLines(ids);
}

/** Customer asks for a return of a faulty item, within 7 days of delivery. */
export async function requestShopReturn(orderId: string, reason: string): Promise<ActionResult<true>> {
  return runAction("requestShopReturn", async () => {
    const { user, supabase } = await customer();
    const message = cleanText(reason, 1000);
    if (message.length < 10) invalid("Tell us what is wrong with the item (at least a sentence).");

    const { data: order } = await supabase
      .from("shop_orders")
      .select("id, customer_id, status, payment_status, delivered_at, return_requested_at")
      .eq("id", orderId)
      .maybeSingle();

    if (!order || order.customer_id !== user.id) throw new ActionError("invalid", "We could not find that order.");
    if (order.payment_status !== "paid") invalid("Returns are only possible for paid orders.");
    if (order.status !== "delivered" || !order.delivered_at) invalid("Returns open once the order is delivered or collected.");
    if (order.return_requested_at) invalid("A return is already open for this order.");

    const deliveredAt = new Date(order.delivered_at).getTime();
    if (Date.now() - deliveredAt > RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000) {
      invalid(`Returns are accepted within ${RETURN_WINDOW_DAYS} days of delivery.`);
    }

    const admin = createAdminClient();
    const now = new Date().toISOString();
    const { error } = await admin
      .from("shop_orders")
      .update({ return_requested_at: now, return_reason: message, updated_at: now })
      .eq("id", orderId);
    if (error) throw error;

    await admin.from("shop_order_events").insert({ order_id: orderId, event: "Return requested by customer.", actor_id: user.id });
    await notifyEvent({
      key: `shop-return-requested:${orderId}`,
      event: "Shop return requested",
      subject: "We received your return request",
      message: "Thank you. Our team will review your return request and reply soon.",
      facts: [["Order", orderId.slice(0, 8).toUpperCase()], ["Reason", message]],
      customer: await profileContact(user.id),
    });
    revalidateShop();
    return true as const;
  });
}

export async function saveShopProduct(input: ShopProductInput): Promise<ActionResult<{ id: string }>> {
  return runAction("saveShopProduct", async () => {
    const { supabase } = await staff();

    const name = cleanText(input.name, 160);
    if (!name) invalid("Give the product a name.");
    const slug = (cleanText(input.slug, 80) || slugify(name)).toLowerCase();
    if (!SLUG_PATTERN.test(slug)) invalid("The web address can only use lowercase letters, numbers and hyphens.");

    const leadTime = Number(input.leadTimeDays);
    if (!Number.isInteger(leadTime) || leadTime < 1 || leadTime > 90) {
      invalid("Lead time must be between 1 and 90 days.");
    }

    const options = input.options ?? [];
    const cleanOptions = options.map((option) => {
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

    const now = new Date().toISOString();
    const productRow = {
      slug,
      name,
      description: cleanText(input.description, 4000),
      photo_url: input.photoUrl || null,
      photos: [...new Set((input.photos ?? []).filter((url) => typeof url === "string" && url.length < 600))].slice(0, 7),
      lead_time_days: leadTime,
      category: cleanText(input.category ?? "", 60) || null,
      active: Boolean(input.active),
      updated_at: now,
    };

    const productQuery = input.id
      ? supabase.from("shop_products").update(productRow).eq("id", input.id).select("id").single()
      : supabase.from("shop_products").insert(productRow).select("id").single();
    const { data: product, error: productError } = await productQuery;
    if (productError) {
      if (productError.code === "23505") invalid("Another product already uses that web address. Change the address.");
      throw productError;
    }
    if (!product) throw new Error("Product save returned no row");
    const productId = product.id as string;

    // Options are updated in place, so orders keep pointing at the option they bought.
    const keptIds: string[] = [];
    for (const option of cleanOptions) {
      const optionRow = {
        product_id: productId,
        kind: option.kind,
        label: option.label,
        price: option.price,
        active: option.active,
        sort_order: cleanOptions.indexOf(option),
      };
      if (option.id) {
        const { error } = await supabase.from("shop_product_options").update(optionRow).eq("id", option.id);
        if (error) throw error;
        keptIds.push(option.id);
      } else {
        const { data, error } = await supabase.from("shop_product_options").insert(optionRow).select("id").single();
        if (error || !data) throw error ?? new Error("Option save returned no row");
        keptIds.push(data.id as string);
      }
    }

    // Options removed in the editor are switched off, never deleted, so old orders stay readable.
    const { data: existing } = await supabase.from("shop_product_options").select("id").eq("product_id", productId);
    const removed = (existing ?? []).map((row) => row.id as string).filter((id) => !keptIds.includes(id));
    if (removed.length > 0) {
      const { error } = await supabase.from("shop_product_options").update({ active: false }).in("id", removed);
      if (error) throw error;
    }

    revalidateShop();
    return { id: productId };
  });
}

export async function setShopOrderStep(
  orderId: string,
  status: ShopOrderStatus,
  trackingNumber?: string,
): Promise<ActionResult<true>> {
  return runAction("setShopOrderStep", async () => {
    const { supabase, user } = await staff();
    if (!ORDER_STEPS.includes(status)) invalid("Choose a valid order step.");

    const { data: order } = await supabase
      .from("shop_orders")
      .select("id, status, payment_status, delivery_method, customer_id")
      .eq("id", orderId)
      .maybeSingle();
    if (!order) invalid("We could not find that order.");
    if (order.payment_status !== "paid") invalid("Wait for payment before changing the order.");

    const current = ORDER_STEPS.indexOf(order.status as ShopOrderStatus);
    const next = ORDER_STEPS.indexOf(status);
    if (next < current) invalid("Orders move forward through their steps only.");
    if (next === current) return true as const;

    const tracking = cleanText(trackingNumber, 60);
    if (status === "dispatched" && order.delivery_method === "courier" && !tracking) {
      invalid("Enter the courier tracking number before marking the order dispatched.");
    }

    const now = new Date().toISOString();
    const update: Record<string, unknown> = { status, updated_at: now };
    if (tracking) update.tracking_number = tracking;
    if (status === "delivered") update.delivered_at = now;

    const { error } = await supabase.from("shop_orders").update(update).eq("id", orderId);
    if (error) throw error;

    await supabase.from("shop_order_events").insert({
      order_id: orderId,
      event: `Moved to: ${STEP_LABELS[status]}${tracking ? ` (tracking ${tracking})` : ""}`,
      actor_id: user.id,
    });
    await notifyEvent({
      key: `shop-status:${orderId}:${status}`,
      event: `Shop order ${STEP_LABELS[status]}`,
      subject: `Your order is ${STEP_LABELS[status].toLowerCase()}`,
      message: `Your order is now ${STEP_LABELS[status].toLowerCase()}.`,
      facts: [
        ["Order", orderId.slice(0, 8).toUpperCase()],
        ["Status", STEP_LABELS[status]],
        ...(tracking ? [["Tracking number", tracking] as [string, string]] : []),
      ],
      customer: await profileContact(order.customer_id),
    });
    revalidateShop();
    return true as const;
  });
}

export async function resolveShopReturn(
  orderId: string,
  resolution: "refund" | "exchange" | "declined",
): Promise<ActionResult<true>> {
  return runAction("resolveShopReturn", async () => {
    const { supabase, user } = await staff();
    if (!["refund", "exchange", "declined"].includes(resolution)) invalid("Choose refund, exchange or declined.");

    const { data: order } = await supabase
      .from("shop_orders")
      .select("id, return_requested_at, return_closed_at, customer_id")
      .eq("id", orderId)
      .maybeSingle();
    if (!order || !order.return_requested_at) invalid("There is no open return for this order.");
    if (order.return_closed_at) invalid("This return is already closed.");

    const now = new Date().toISOString();
    const { error } = await supabase
      .from("shop_orders")
      .update({ return_resolution: resolution, return_closed_at: now, updated_at: now })
      .eq("id", orderId);
    if (error) throw error;

    await supabase.from("shop_order_events").insert({
      order_id: orderId,
      event: `Return closed: ${resolution}.`,
      actor_id: user.id,
    });
    await notifyEvent({
      key: `shop-return-resolved:${orderId}:${resolution}`,
      event: `Shop return ${resolution}`,
      subject: "Update on your return request",
      message: `Your return has been closed: ${resolution}.`,
      facts: [["Order", orderId.slice(0, 8).toUpperCase()], ["Outcome", resolution]],
      customer: await profileContact(order.customer_id),
    });
    revalidateShop();
    return true as const;
  });
}

export async function saveShopSettings(input: { courierFee: number; pickupAddress: string }): Promise<ActionResult<true>> {
  return runAction("saveShopSettings", async () => {
    const { supabase } = await staff();
    const courierFee = toWholeShillings(input.courierFee, "The courier fee");
    const { error } = await supabase
      .from("shop_settings")
      .update({
        courier_fee: courierFee,
        pickup_address: cleanText(input.pickupAddress, 300) || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) throw error;
    revalidateShop();
    return true as const;
  });
}
