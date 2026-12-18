"use client";

import { useEffect, useState } from "react";
import { loadShopCartLines } from "@/lib/actions/shop";
import { removeFromCart, type CartLine } from "@/lib/shop/cart";
import type { ShopCartLine } from "@/lib/services/shop";

type Loaded = { key: string; lines: ShopCartLine[] } | { key: string; error: true } | null;

/**
 * Current names, photos and prices for the cart lines. Lines that are no longer
 * for sale are removed from the cart once the details have loaded.
 */
export function useCartDetails(lines: CartLine[]) {
  const idsKey = [...new Set(lines.map((line) => line.optionId))].sort().join(",");
  const [loaded, setLoaded] = useState<Loaded>(null);

  useEffect(() => {
    if (!idsKey) return;
    let cancelled = false;
    loadShopCartLines(idsKey.split(","))
      .then((result) => {
        if (!cancelled) setLoaded({ key: idsKey, lines: result });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: idsKey, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  const current = loaded && loaded.key === idsKey ? loaded : null;
  const details = current && "lines" in current ? current.lines : null;
  const error = current !== null && "error" in current;

  useEffect(() => {
    if (!details) return;
    const live = new Set(details.map((line) => line.optionId));
    lines.forEach((line) => {
      if (!live.has(line.optionId)) removeFromCart(line.optionId);
    });
    // Only the cart contents matter here, not the rendering details.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details]);

  return { details, error, loading: idsKey !== "" && !current };
}
