"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addToCart } from "@/lib/shop/cart";
import type { ShopProduct } from "@/lib/services/shop";

const MAX_QUANTITY = 10;

/** Choose a size or colour and quantity, then add the item to the cart. */
export function AddToCart({ product }: { product: ShopProduct }) {
  const [optionId, setOptionId] = useState(product.options[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const router = useRouter();
  const option = product.options.find((o) => o.id === optionId) ?? product.options[0];

  const add = () => {
    if (!option) return;
    addToCart(option.id, quantity);
    toast.success(`${product.name} added to your cart`, {
      action: { label: "View cart", onClick: () => router.push("/cart") },
    });
  };

  if (!option) {
    return <p className="text-sm text-muted-foreground">This item is not available right now.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="shop-option" className="text-sm font-semibold">
          {option.kind === "colour" ? "Colour" : "Size"}
        </Label>
        <select
          id="shop-option"
          value={optionId}
          onChange={(e) => setOptionId(e.target.value)}
          className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
        >
          {product.options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label} · KES {o.price.toLocaleString("en-KE")}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="shop-quantity" className="text-sm font-semibold">
          Quantity
        </Label>
        <Input
          id="shop-quantity"
          type="number"
          min={1}
          max={MAX_QUANTITY}
          value={quantity}
          onChange={(e) => setQuantity(Math.min(MAX_QUANTITY, Math.max(1, Number(e.target.value) || 1)))}
          className="h-11 w-28 rounded-xl"
        />
      </div>

      <div className="space-y-3">
        <Button
          type="button"
          onClick={add}
          className="h-12 w-full rounded-full bg-accent text-base font-semibold text-accent-foreground hover:bg-accent/90"
        >
          Add to cart · KES {(option.price * quantity).toLocaleString("en-KE")}
        </Button>
        <Link href="/cart" className="block text-center text-sm font-medium text-muted-foreground hover:text-foreground">
          View cart
        </Link>
      </div>
    </div>
  );
}
