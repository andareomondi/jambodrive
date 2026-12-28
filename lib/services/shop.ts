import { apiFetch } from "@/lib/api/client";

/**
 * Read access for the shop, served by the Django backend.
 * Only live products and options are returned. Prices are whole shillings (KES).
 */

export type ShopOptionKind = "size" | "colour";

export interface ShopOption {
  id: string;
  kind: ShopOptionKind;
  label: string;
  price: number;
  sort_order: number;
}

export interface ShopProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  photo_url: string | null;
  /** Cover first, then the other gallery photos in order. */
  gallery: string[];
  lead_time_days: number;
  category: string | null;
  created_at: string;
  options: ShopOption[];
}

export interface ShopSettings {
  courier_fee: number;
  pickup_address: string | null;
}

/** A product as the backend returns it. */
interface BackendProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  photo_url: string | null;
  photos: string[];
  category: string | null;
  lead_time_days: number;
  active: boolean;
  created_at: string;
  options: (ShopOption & { active?: boolean })[];
}

function toProduct(p: BackendProduct): ShopProduct {
  const options = (p.options ?? [])
    .filter((option) => option.active !== false)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ id, kind, label, price, sort_order }) => ({ id, kind, label, price, sort_order }));

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    photo_url: p.photo_url ?? null,
    gallery: [p.photo_url, ...(p.photos ?? [])].filter((url): url is string => Boolean(url)),
    lead_time_days: p.lead_time_days,
    category: p.category ?? null,
    created_at: p.created_at,
    options,
  };
}

/** Live products that have at least one option to buy. */
export async function getShopProducts(): Promise<ShopProduct[]> {
  try {
    const products = await apiFetch<BackendProduct[]>("/shop/products/", { revalidate: 300 });
    return products
      .filter((p) => p.active)
      .map(toProduct)
      .filter((product) => product.options.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.error(`[shop] getShopProducts failed: ${(err as Error).message}`);
    return [];
  }
}

export async function getShopProductBySlug(slug: string): Promise<ShopProduct | null> {
  const products = await getShopProducts();
  return products.find((product) => product.slug === slug) ?? null;
}

export async function getShopSettings(): Promise<ShopSettings> {
  const fallback: ShopSettings = { courier_fee: 500, pickup_address: null };
  try {
    return await apiFetch<ShopSettings>("/shop/settings/", { revalidate: 300 });
  } catch (err) {
    console.error(`[shop] getShopSettings failed: ${(err as Error).message}`);
    return fallback;
  }
}

export type ShopStep = "being_made" | "packed" | "dispatched" | "delivered";

export interface ShopOrderItem {
  id: string;
  product_name: string;
  option_label: string;
  quantity: number;
  unit_price: number;
}

export interface ShopOrderRow {
  id: string;
  subtotal: number;
  items: ShopOrderItem[];
  delivery_method: "pickup" | "courier";
  delivery_fee: number;
  total_amount: number;
  delivery_town: string | null;
  lead_time_days: number;
  status: ShopStep;
  tracking_number: string | null;
  delivered_at: string | null;
  payment_status: "pending" | "paid" | "failed";
  payment_failure_reason: string | null;
  return_requested_at: string | null;
  return_resolution: "refund" | "exchange" | "declined" | null;
  return_closed_at: string | null;
  created_at: string;
}

/** The signed-in customer's own orders, newest first. */
export async function getCustomerShopOrders(): Promise<ShopOrderRow[]> {
  try {
    const orders = await apiFetch<ShopOrderRow[]>("/shop/orders/mine/", { auth: true });
    return [...orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
  } catch (err) {
    console.error(`[shop] getCustomerShopOrders failed: ${(err as Error).message}`);
    return [];
  }
}

/** One cart line as shown to the shopper: the current name, option, price and photo. */
export interface ShopCartLine {
  optionId: string;
  productId: string;
  slug: string;
  productName: string;
  photoUrl: string | null;
  optionLabel: string;
  optionKind: ShopOptionKind;
  price: number;
  leadTimeDays: number;
}

/** Current details for cart options. Options or products that are no longer live are left out. */
export async function getShopCartLines(optionIds: string[]): Promise<ShopCartLine[]> {
  if (optionIds.length === 0) return [];
  const rows = await apiFetch<
    {
      option_id: string;
      product_id: string;
      slug: string;
      product_name: string;
      option_kind: ShopOptionKind;
      label: string;
      price: number;
      photo_url: string | null;
      lead_time_days: number;
    }[]
  >("/shop/cart/lines/", { method: "POST", body: { option_ids: optionIds } });

  return rows.map((row) => ({
    optionId: row.option_id,
    productId: row.product_id,
    slug: row.slug,
    productName: row.product_name,
    photoUrl: row.photo_url ?? null,
    optionLabel: row.label,
    optionKind: row.option_kind,
    price: row.price,
    leadTimeDays: row.lead_time_days,
  }));
}
