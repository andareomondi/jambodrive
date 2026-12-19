"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Minus, Plus, RotateCcw, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addToCart } from "@/lib/shop/cart";
import type { ShopProduct } from "@/lib/services/shop";
import { cn } from "@/lib/utils";

const MAX_QUANTITY = 10;

/** Price, size or colour, quantity and the buy buttons, with a buy bar on phones once the main buttons scroll away. */
export function ProductPurchase({
  product,
  courierFee,
  pickupAddress,
}: {
  product: ShopProduct;
  courierFee: number;
  pickupAddress: string | null;
}) {
  const router = useRouter();
  const [optionId, setOptionId] = useState(product.options[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [mainVisible, setMainVisible] = useState(true);
  const mainButtons = useRef<HTMLDivElement>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const option = product.options.find((o) => o.id === optionId) ?? product.options[0];
  const kindLabel = option?.kind === "colour" ? "Colour" : "Size";
  const pricesDiffer = new Set(product.options.map((o) => o.price)).size > 1;
  const lineTotal = (option?.price ?? 0) * quantity;

  useEffect(() => {
    const el = mainButtons.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setMainVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  if (!option) {
    return <p className="text-sm text-muted-foreground">This item is not available right now.</p>;
  }

  const add = () => {
    addToCart(option.id, quantity);
    setJustAdded(true);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setJustAdded(false), 1800);
    toast.success(`${product.name} added to your cart`, {
      action: { label: "View cart", onClick: () => router.push("/cart") },
    });
  };

  const buyNow = () => {
    addToCart(option.id, quantity);
    router.push("/checkout");
  };

  return (
    <div className="space-y-7">
      <div>
        <p className="text-2xl font-semibold tabular-nums">KES {option.price.toLocaleString("en-KE")}</p>
        {pricesDiffer && <p className="mt-0.5 text-sm text-muted-foreground">Price depends on the {kindLabel.toLowerCase()} you choose.</p>}
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold" id="option-label">
          {kindLabel}: <span className="font-normal text-muted-foreground">{option.label}</span>
        </p>
        <div role="radiogroup" aria-labelledby="option-label" className="flex flex-wrap gap-2">
          {product.options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={o.id === optionId}
              onClick={() => setOptionId(o.id)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                o.id === optionId ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/50",
              )}
            >
              {o.label}
              {pricesDiffer && <span className="ml-2 opacity-70 tabular-nums">{o.price.toLocaleString("en-KE")}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold">Quantity</p>
        <div className="inline-flex items-center rounded-full border border-border" role="group" aria-label="Quantity">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
          >
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <span className="min-w-10 text-center text-sm font-semibold tabular-nums" aria-live="polite">{quantity}</span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1))}
            disabled={quantity >= MAX_QUANTITY}
            aria-label="Increase quantity"
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div ref={mainButtons} className="space-y-3">
        <Button
          type="button"
          onClick={add}
          className="h-13 w-full rounded-full bg-accent py-3.5 text-base font-semibold text-accent-foreground hover:bg-accent/90"
        >
          {justAdded ? "Added to cart" : `Add to cart · KES ${lineTotal.toLocaleString("en-KE")}`}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={buyNow}
          className="h-13 w-full rounded-full border-foreground/30 py-3.5 text-base font-semibold"
        >
          Buy now
        </Button>
      </div>

      <ul className="space-y-3 border-t border-border pt-6 text-sm">
        <li className="flex gap-3">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
          <span>Made to order. Ready in about {product.lead_time_days} days.</span>
        </li>
        <li className="flex gap-3">
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
          <span>
            Courier across Kenya for KES {courierFee.toLocaleString("en-KE")}, or collect from our office
            {pickupAddress ? ` at ${pickupAddress}` : ""}.
          </span>
        </li>
        <li className="flex gap-3">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
          <span>Faulty items can be returned within 7 days of delivery.</span>
        </li>
      </ul>

      {!mainVisible && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-4 pr-16">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{product.name}</p>
              <p className="text-sm tabular-nums text-muted-foreground">KES {lineTotal.toLocaleString("en-KE")}</p>
            </div>
            <Button type="button" onClick={add} className="ml-auto h-11 shrink-0 rounded-full bg-accent px-6 font-semibold text-accent-foreground hover:bg-accent/90">
              {justAdded ? "Added" : "Add to cart"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
