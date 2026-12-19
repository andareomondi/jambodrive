import { createPublicClient } from "@/lib/supabase/public";

/**
 * Read access for the shop. Only live products and options are returned.
 * Prices are whole shillings (KES).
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

type Row = Record<string, unknown>;

const PRODUCT_SELECT =
  "id, slug, name, description, photo_url, photos, lead_time_days, category, created_at, active, options:shop_product_options(id, kind, label, price, sort_order, active)";

function toProduct(row: Row): ShopProduct | null {
  const options = ((row.options as (ShopOption & { active: boolean })[] | null) ?? [])
    .filter((option) => option.active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ id, kind, label, price, sort_order }) => ({ id, kind, label, price, sort_order }));

  return {
    id: row.id as string,
    slug: row.slug as string,
    name: row.name as string,
    description: row.description as string,
    photo_url: (row.photo_url as string | null) ?? null,
    gallery: [row.photo_url as string | null, ...(((row.photos as string[] | null) ?? []))].filter(
      (url): url is string => Boolean(url),
    ),
    lead_time_days: row.lead_time_days as number,
    category: (row.category as string | null) ?? null,
    created_at: row.created_at as string,
    options,
  };
}

/** Live products that have at least one option to buy. */
export async function getShopProducts(): Promise<ShopProduct[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("shop_products")
    .select(PRODUCT_SELECT)
    .eq("active", true)
    .order("name");

  if (error) {
    console.error(`[shop] getShopProducts failed: ${error.message}`);
    return [];
  }

  return ((data as unknown as Row[]) ?? [])
    .map(toProduct)
    .filter((product): product is ShopProduct => product !== null && product.options.length > 0);
}

export async function getShopProductBySlug(slug: string): Promise<ShopProduct | null> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("shop_products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error) {
    console.error(`[shop] getShopProductBySlug failed: ${error.message}`);
    return null;
  }
  if (!data) return null;
  const product = toProduct(data as unknown as Row);
  return product && product.options.length > 0 ? product : null;
}

export async function getShopSettings(): Promise<ShopSettings> {
  const fallback: ShopSettings = { courier_fee: 500, pickup_address: null };
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("shop_settings")
    .select("courier_fee, pickup_address")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    if (error) console.error(`[shop] getShopSettings failed: ${error.message}`);
    return fallback;
  }
  return {
    courier_fee: data.courier_fee,
    pickup_address: data.pickup_address ?? null,
  };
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

/** The signed-in customer's own orders, newest first. Row-level security limits the rows. */
export async function getCustomerShopOrders(): Promise<ShopOrderRow[]> {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_orders")
    .select(
      "id, subtotal, items:shop_order_items(id, product_name, option_label, quantity, unit_price), delivery_method, delivery_fee, total_amount, delivery_town, lead_time_days, status, tracking_number, delivered_at, payment_status, payment_failure_reason, return_requested_at, return_resolution, return_closed_at, created_at",
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error(`[shop] getCustomerShopOrders failed: ${error.message}`);
    return [];
  }
  return (data as unknown as ShopOrderRow[]) ?? [];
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
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("shop_product_options")
    .select("id, kind, label, price, active, product:shop_products(id, slug, name, photo_url, lead_time_days, active)")
    .in("id", optionIds);
  if (error) throw error;

  return (data ?? []).flatMap((row) => {
    const product = row.product as unknown as {
      id: string;
      slug: string;
      name: string;
      photo_url: string | null;
      lead_time_days: number;
      active: boolean;
    } | null;
    if (!row.active || !product || !product.active) return [];
    return [
      {
        optionId: row.id as string,
        productId: product.id,
        slug: product.slug,
        productName: product.name,
        photoUrl: product.photo_url ?? null,
        optionLabel: row.label as string,
        optionKind: row.kind as ShopOptionKind,
        price: row.price as number,
        leadTimeDays: product.lead_time_days,
      },
    ];
  });
}
