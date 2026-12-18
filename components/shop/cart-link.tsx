"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { cartCount, useCart } from "@/lib/shop/cart";

/** Cart icon with the item count, for the shop header. */
export function CartLink() {
  const count = cartCount(useCart());
  return (
    <Link href="/cart" className="relative inline-flex items-center gap-1.5 hover:text-foreground" aria-label={`Cart, ${count} items`}>
      <ShoppingBag className="h-4 w-4" aria-hidden />
      <span>Cart</span>
      {count > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-accent-foreground tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}
