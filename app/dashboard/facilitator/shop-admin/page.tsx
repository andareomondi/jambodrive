import type { Metadata } from "next";
import { requireRole, STAFF_ROLES } from "@/lib/auth/require-role";
import { apiFetch } from "@/lib/api/client";
import { ShopManager } from "@/components/shop/staff/shop-manager";

export const metadata: Metadata = {
  title: "Shop | Cosmara Operations",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type StaffProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  photo_url: string | null;
  photos: string[];
  lead_time_days: number;
  category: string | null;
  active: boolean;
  options: { id: string; kind: "size" | "colour"; label: string; price: number; sort_order: number; active: boolean }[];
};

export default async function FacilitatorShopPage() {
  await requireRole(STAFF_ROLES);

  const [products, orders, settings] = await Promise.all([
    apiFetch<StaffProduct[]>("/staff/shop/products/", { auth: true }).catch(() => []),
    apiFetch<Record<string, unknown>[]>("/staff/shop/orders/", { auth: true }).catch(() => []),
    apiFetch<{ courier_fee: number; pickup_address: string | null }>("/staff/shop/settings/", { auth: true }).catch(
      () => ({ courier_fee: 500, pickup_address: null }),
    ),
  ]);

  return (
    <ShopManager
      products={products
        .map((product) => ({
          ...product,
          options: [...(product.options ?? [])].sort((a, b) => a.sort_order - b.sort_order),
        }))
        .sort((a, b) => a.name.localeCompare(b.name))}
      orders={(orders as never[]).slice(0, 300)}
      settings={{
        courierFee: settings.courier_fee ?? 500,
        pickupAddress: settings.pickup_address ?? "",
      }}
    />
  );
}
