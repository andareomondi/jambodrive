"use client";

import Link from "next/link";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppImage } from "@/components/ui/app-image";
import { cartCount, removeFromCart, setCartQuantity, useCart } from "@/lib/shop/cart";
import { useCartDetails } from "@/lib/shop/use-cart-details";
import { surfaceUrl } from "@/lib/routing/surfaces";

const MAX_QUANTITY = 10;

export function CartView({ courierFee }: { courierFee: number }) {
  const lines = useCart();
  const { details, error, loading } = useCartDetails(lines);

  if (lines.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border p-12 text-center">
        <p className="font-semibold">Your cart is empty.</p>
        <p className="mt-1 text-sm text-muted-foreground">Add something you like from the shop and it will wait for you here.</p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent/90"
        >
          Browse the shop
        </Link>
      </div>
    );
  }

  if (error) {
    return <p className="rounded-3xl border border-border p-8 text-sm text-muted-foreground">Your cart could not be loaded. Refresh the page to try again.</p>;
  }

  if (loading || !details) {
    return <p className="p-8 text-sm text-muted-foreground">Loading your cart…</p>;
  }

  const rows = details
    .map((item) => ({ item, quantity: lines.find((l) => l.optionId === item.optionId)?.quantity ?? 0 }))
    .filter((row) => row.quantity > 0);
  const subtotal = rows.reduce((sum, row) => sum + row.item.price * row.quantity, 0);
  const leadTime = Math.max(0, ...rows.map((row) => row.item.leadTimeDays));
  const itemCount = cartCount(lines);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
      <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
        {rows.map(({ item, quantity }) => (
          <li key={item.optionId} className="flex gap-4 p-5 sm:gap-6 sm:p-6">
            <Link href={`/${item.slug}`} className="relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl bg-secondary sm:h-32 sm:w-28">
              {item.photoUrl ? (
                <AppImage src={item.photoUrl} alt="" fill sizes="112px" className="object-cover" />
              ) : null}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <Link href={`/${item.slug}`} className="font-semibold hover:underline underline-offset-4">
                    {item.productName}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {item.optionKind === "colour" ? "Colour" : "Size"}: {item.optionLabel}
                  </p>
                  <p className="text-sm text-muted-foreground tabular-nums">KES {item.price.toLocaleString("en-KE")} each</p>
                </div>
                <p className="shrink-0 font-semibold tabular-nums">KES {(item.price * quantity).toLocaleString("en-KE")}</p>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center rounded-full border border-border" role="group" aria-label={`Quantity for ${item.productName}`}>
                  <button
                    type="button"
                    onClick={() => setCartQuantity(item.optionId, quantity - 1)}
                    disabled={quantity <= 1}
                    className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <span className="min-w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCartQuantity(item.optionId, Math.min(MAX_QUANTITY, quantity + 1))}
                    disabled={quantity >= MAX_QUANTITY}
                    className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCart(item.optionId)}
                  className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden /> Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit space-y-5 rounded-3xl border border-border bg-card p-6 lg:sticky lg:top-24">
        <h2 className="font-display text-2xl font-medium">Summary</h2>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{itemCount} items</span>
          <span className="tabular-nums">KES {subtotal.toLocaleString("en-KE")}</span>
        </div>
        <p className="text-sm text-muted-foreground">
          Delivery is KES {courierFee.toLocaleString("en-KE")} by courier, or free if you collect. You choose at checkout.
        </p>
        <p className="text-sm text-muted-foreground">Made to order, ready in about {leadTime} days.</p>
        <Button asChild className="h-12 w-full rounded-full bg-accent text-base font-semibold text-accent-foreground hover:bg-accent/90">
          <Link href="/checkout">Checkout</Link>
        </Button>
        <Link href={surfaceUrl("shop", "/")} className="block text-center text-sm font-medium text-muted-foreground hover:text-foreground">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
