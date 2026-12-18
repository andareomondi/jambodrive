import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { OrderCard } from "@/components/shop/order-card";
import { surfaceUrl } from "@/lib/routing/surfaces";
import type { ShopOrderRow } from "@/lib/services/shop";

/** The Shop tab in the customer dashboard: the same order cards as the shop's My Orders page. */
export function ShopOrdersList({ orders }: { orders: ShopOrderRow[] }) {
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center p-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <ShoppingBag className="h-5 w-5 text-muted-foreground" aria-hidden />
        </div>
        <p className="font-semibold text-foreground">No shop orders yet</p>
        <p className="mb-6 mt-1 max-w-sm text-sm text-muted-foreground">
          Handmade goods from Maasai Market makers. Your orders, their progress and any return requests appear here.
        </p>
        <Link
          href={surfaceUrl("shop")}
          className="inline-flex items-center rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent/90"
        >
          Browse the shop
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-4 p-4 sm:p-6">
      {orders.map((order) => (
        <li key={order.id}>
          <OrderCard order={order} />
        </li>
      ))}
    </ul>
  );
}
