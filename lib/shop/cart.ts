"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * The shopping cart lives in this browser. Prices are never stored here: the
 * server re-prices every line when the order is placed.
 */
export interface CartLine {
  optionId: string;
  quantity: number;
}

const KEY = "cosmara-shop-cart";
const MAX_QUANTITY = 10;
const MAX_LINES = 30;
const EVENT = "shop-cart-change";

function read(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (line): line is CartLine =>
          typeof line?.optionId === "string" &&
          Number.isInteger(line?.quantity) &&
          line.quantity >= 1 &&
          line.quantity <= MAX_QUANTITY,
      )
      .slice(0, MAX_LINES);
  } catch {
    return [];
  }
}

function write(lines: CartLine[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // Storage can be blocked (private windows). The cart then works for this page only.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function addToCart(optionId: string, quantity: number) {
  const lines = read();
  const existing = lines.find((line) => line.optionId === optionId);
  if (existing) {
    existing.quantity = Math.min(MAX_QUANTITY, existing.quantity + quantity);
  } else if (lines.length < MAX_LINES) {
    lines.push({ optionId, quantity: Math.min(MAX_QUANTITY, quantity) });
  }
  write(lines);
}

export function setCartQuantity(optionId: string, quantity: number) {
  const next = read().map((line) =>
    line.optionId === optionId ? { ...line, quantity: Math.min(MAX_QUANTITY, Math.max(1, quantity)) } : line,
  );
  write(next);
}

export function removeFromCart(optionId: string) {
  write(read().filter((line) => line.optionId !== optionId));
}

export function clearCart() {
  write([]);
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The cart in this browser. Empty on the server and on the first render, so pages never mismatch. */
export function useCart(): CartLine[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(KEY) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  return useMemo(() => {
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CartLine[]) : [];
    } catch {
      return [];
    }
  }, [raw]);
}

export function cartCount(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
