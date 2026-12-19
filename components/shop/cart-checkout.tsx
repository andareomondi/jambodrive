"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaystackPaymentDialog } from "@/components/booking/paystack-payment-dialog";
import { runCustomerAction } from "@/lib/actions/run-customer-action";
import { placeShopOrder } from "@/lib/actions/shop";
import { clearDraft, continueOrSignIn, useRestoreDraft } from "@/lib/booking/draft";
import { cartCount, clearCart, useCart } from "@/lib/shop/cart";
import { useCartDetails } from "@/lib/shop/use-cart-details";
import { useMpesaPayment } from "@/hooks/use-mpesa-payment";
import { CheckoutSteps } from "@/components/shop/checkout-steps";
import { cn } from "@/lib/utils";

interface CheckoutDraft {
  method: "pickup" | "courier";
  name: string;
  phone: string;
  town: string;
  address: string;
}

export function CartCheckout({
  courierFee,
  pickupAddress,
}: {
  courierFee: number;
  pickupAddress: string | null;
}) {
  const lines = useCart();
  const { details, error, loading } = useCartDetails(lines);
  const [method, setMethod] = useState<"pickup" | "courier">("courier");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [town, setTown] = useState("");
  const [address, setAddress] = useState("");
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [placedTotal, setPlacedTotal] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useRestoreDraft<CheckoutDraft>("shop-cart", (draft) => {
    if (draft) {
      setMethod(draft.method);
      setName(draft.name);
      setPhone(draft.phone);
      setTown(draft.town);
      setAddress(draft.address);
    }
  });

  const rows = useMemo(
    () =>
      (details ?? [])
        .map((item) => ({ item, quantity: lines.find((l) => l.optionId === item.optionId)?.quantity ?? 0 }))
        .filter((row) => row.quantity > 0),
    [details, lines],
  );
  const subtotal = rows.reduce((sum, row) => sum + row.item.price * row.quantity, 0);
  const deliveryFee = method === "courier" ? courierFee : 0;
  const total = subtotal + deliveryFee;
  const leadTime = Math.max(0, ...rows.map((row) => row.item.leadTimeDays));

  const payment = useMpesaPayment({
    onPaid: () => {
      toast.success("Payment confirmed. We have started on your order.");
    },
  });

  const paymentMessage =
    payment.phase === "success" ? "Payment confirmed. We have started on your order." : payment.message;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rows.length === 0 || isSubmitting) return;

    const draft: CheckoutDraft = { method, name, phone, town, address };
    const signedIn = await continueOrSignIn("shop-cart", draft, window.location.pathname);
    if (!signedIn) return;

    setIsSubmitting(true);
    try {
      const order = await runCustomerAction(() =>
        placeShopOrder({
          lines: lines.map((line) => ({ optionId: line.optionId, quantity: line.quantity })),
          deliveryMethod: method,
          recipientName: name,
          recipientPhone: phone,
          deliveryTown: town,
          deliveryAddress: address,
        }),
      );
      if (!order) return;

      clearDraft("shop-cart");
      clearCart();
      setPlacedOrderId(order.orderId);
      setPlacedTotal(order.total);
      payment.reset();

      payment.start({
        pollType: "shop",
        phone,
        watch: {
          table: "shop_orders",
          id: order.orderId,
          statusColumn: "payment_status",
          paidValue: "paid",
          failedValue: "failed",
          reasonColumn: "payment_failure_reason",
          receiptColumn: "mpesa_receipt_number",
          amountColumn: "paid_amount",
        },
        initiate: async () => {
          const response = await fetch("/api/payments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "initiate", kind: "shop", id: order.orderId, phone }),
          });
          const result = await response.json();
          return {
            success: Boolean(result.success),
            authorizationUrl: typeof result.authorizationUrl === "string" ? result.authorizationUrl : undefined,
            error: result.error ?? null,
          };
        },
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (placedOrderId) {
    return (
      <>
        <CheckoutSteps current={3} />
        <div className="mx-auto max-w-xl space-y-4 rounded-3xl border border-border bg-card p-8 text-center">
          <h2 className="font-display text-3xl font-medium">Order placed</h2>
          <p className="text-sm text-muted-foreground">Complete the M-Pesa prompt on your phone to start making your order.</p>
          {payment.phase === "success" && (
            <Link href="/orders" className="inline-block font-semibold text-accent underline underline-offset-4">
              Track your order
            </Link>
          )}
        </div>
        <PaystackPaymentDialog
          canResend={payment.canResend}
          onResend={payment.resend}
          open={payment.phase !== "idle"}
          state={payment.phase === "idle" ? "processing" : payment.phase}
          phone={phone}
          amount={placedTotal}
          description="Cosmara shop order"
          message={paymentMessage}
          receiptNumber={payment.outcome.receiptNumber}
          canDismiss={payment.slow}
          onClose={payment.reset}
          onRetry={payment.reset}
        />
      </>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border p-12 text-center">
        <p className="font-semibold">Your cart is empty.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-accent underline underline-offset-4">
          Browse the shop
        </Link>
      </div>
    );
  }

  if (error) {
    return <p className="rounded-3xl border border-border p-8 text-sm text-muted-foreground">Your cart could not be loaded. Refresh the page to try again.</p>;
  }

  if (loading || !details) {
    return <p className="p-8 text-sm text-muted-foreground">Loading your order…</p>;
  }

  return (
    <>
      <CheckoutSteps current={2} />
      <h1 className="mb-8 font-display text-4xl font-medium tracking-tight sm:text-5xl">Checkout</h1>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <form onSubmit={handleSubmit} className="space-y-8">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">How should we get it to you?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { value: "courier" as const, title: "Courier across Kenya", note: `KES ${courierFee.toLocaleString("en-KE")} flat delivery fee` },
                { value: "pickup" as const, title: "Collect from our office", note: pickupAddress ?? "Address sent with your order confirmation" },
              ].map((choice) => (
                <label
                  key={choice.value}
                  className={cn(
                    "cursor-pointer rounded-xl border p-4 transition-colors",
                    method === choice.value ? "border-accent bg-accent/5" : "border-border hover:border-accent/50",
                  )}
                >
                  <input
                    type="radio"
                    name="delivery"
                    value={choice.value}
                    checked={method === choice.value}
                    onChange={() => setMethod(choice.value)}
                    className="sr-only"
                  />
                  <span className="block text-sm font-semibold">{choice.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{choice.note}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="shop-name" className="text-sm font-semibold">Name for the order</Label>
              <Input id="shop-name" required value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shop-phone" className="text-sm font-semibold">Phone (M-Pesa)</Label>
              <Input id="shop-phone" type="tel" required placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 rounded-xl" />
            </div>
          </div>

          {method === "courier" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="shop-town" className="text-sm font-semibold">Town</Label>
                <Input id="shop-town" required value={town} onChange={(e) => setTown(e.target.value)} className="h-11 rounded-xl" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shop-address" className="text-sm font-semibold">Delivery address</Label>
                <Input id="shop-address" required value={address} onChange={(e) => setAddress(e.target.value)} className="h-11 rounded-xl" />
              </div>
            </div>
          )}

          <p className="text-xs leading-6 text-muted-foreground">
            Made to order, so this takes about {leadTime} days to prepare. Full payment is taken now. You can request a
            return within 7 days of delivery if an item is faulty.
          </p>

          <Button
            type="submit"
            disabled={isSubmitting || rows.length === 0}
            className="h-12 w-full rounded-full bg-accent text-base font-semibold text-accent-foreground hover:bg-accent/90"
          >
            {isSubmitting ? "Starting…" : `Pay KES ${total.toLocaleString("en-KE")} and place order`}
          </Button>

        </form>

        <aside className="h-fit space-y-4 rounded-3xl border border-border bg-card p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-2xl font-medium">Your order</h2>
          <ul className="space-y-3 text-sm">
            {rows.map(({ item, quantity }) => (
              <li key={item.optionId} className="flex justify-between gap-4">
                <span className="min-w-0">
                  {item.productName} · {item.optionLabel} × {quantity}
                </span>
                <span className="shrink-0 tabular-nums">KES {(item.price * quantity).toLocaleString("en-KE")}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Items · {cartCount(lines)}</span>
              <span className="tabular-nums">KES {subtotal.toLocaleString("en-KE")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              <span className="tabular-nums">{deliveryFee === 0 ? "Free" : `KES ${deliveryFee.toLocaleString("en-KE")}`}</span>
            </div>
          </div>
          <div className="flex justify-between border-t border-border pt-4 text-base font-semibold">
            <span>Total</span>
            <span className="tabular-nums">KES {total.toLocaleString("en-KE")}</span>
          </div>
        </aside>
      </div>

    </>
  );
}
