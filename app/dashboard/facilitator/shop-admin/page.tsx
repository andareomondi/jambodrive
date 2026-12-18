import type { Metadata } from "next";
import { requireRole, STAFF_ROLES } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { ShopManager } from "@/components/shop/staff/shop-manager";

export const metadata: Metadata = {
  title: "Shop | Cosmara Operations",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function FacilitatorShopPage() {
  await requireRole(STAFF_ROLES);
  const supabase = await createClient();

  const [vendors, products, orders, settings] = await Promise.all([
    supabase.from("shop_vendors").select("id, name, story, photo_url, active").order("name"),
    supabase
      .from("shop_products")
      .select("id, vendor_id, slug, name, description, photo_url, lead_time_days, category, active, options:shop_product_options(id, kind, label, price, sort_order, active)")
      .order("name"),
    supabase
      .from("shop_orders")
      .select("id, product_name, option_label, vendor_name, quantity, unit_price, delivery_method, delivery_fee, total_amount, recipient_name, recipient_phone, delivery_town, delivery_address, status, tracking_number, delivered_at, payment_status, payment_failure_reason, return_requested_at, return_reason, return_resolution, return_closed_at, created_at")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("shop_settings").select("courier_fee, pickup_address").eq("id", 1).maybeSingle(),
  ]);

  return (
    <ShopManager
      vendors={vendors.data ?? []}
      products={(products.data ?? []).map((product) => ({
        ...product,
        options: [...(product.options ?? [])].sort((a, b) => a.sort_order - b.sort_order),
      }))}
      orders={orders.data ?? []}
      settings={{
        courierFee: settings.data?.courier_fee ?? 500,
        pickupAddress: settings.data?.pickup_address ?? "",
      }}
    />
  );
}
