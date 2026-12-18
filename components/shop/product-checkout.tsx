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
import { useMpesaPayment } from "@/hooks/use-mpesa-payment";
import type { ShopProduct } from "@/lib/services/shop";
import { cn } from "@/lib/utils";

const MAX_QUANTITY = 10;

interface ShopDraft {
  optionId: string;
  quantity: number;
  method: "pickup" | "courier";
  name: string;
  phone: string;
  town: string;
  address: string;
}

export function ProductCheckout({
  product,
  courierFee,
  pickupAddress,
}: {
  product: ShopProduct;
  courierFee: number;
  pickupAddress: string | null;
}) {
  const [optionId, setOptionId] = useState(product.options[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [method, setMethod] = useState<"pickup" | "courier">("courier");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [town, setTown] = useState("");
  const [address, setAddress] = useState("");
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useRestoreDraft<ShopDraft>("shop", (draft) => {
    if (draft && product.options.some((o) => o.id === draft.optionId)) {
      setOptionId(draft.optionId);
      setQuantity(Math.min(Math.max(draft.quantity, 1), MAX_QUANTITY));
      setMethod(draft.method);
      setName(draft.name);
      setPhone(draft.phone);
      setTown(draft.town);
      setAddress(draft.address);
    }
  });

  const option = product.options.find((o) => o.id === optionId) ?? product.options[0];
  const deliveryFee = method === "courier" ? courierFee : 0;
  const total = useMemo(
    () => (option ? option.price * quantity + deliveryFee : 0),
    [option, quantity, deliveryFee],
  );

  const payment = useMpesaPayment({
    onPaid: () => {
      toast.success("Payment confirmed. We have started on your order.");
    },
  });

  const paymentMessage =
    payment.phase === "success"
      ? "Payment confirmed. We have started on your order."
      : payment.message;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!option || isSubmitting) return;

    const draft: ShopDraft = { optionId, quantity, method, name, phone, town, address };
    const signedIn = await continueOrSignIn("shop", draft, window.location.pathname);
    if (!signedIn) return;

    setIsSubmitting(true);
    try {
      const order = await runCustomerAction(() =>
        placeShopOrder({
          optionId: option.id,
          quantity,
          deliveryMethod: method,
          recipientName: name,
          recipientPhone: phone,
          deliveryTown: town,
          deliveryAddress: address,
        }),
      );
      if (!order) return;

      clearDraft("shop");
      setPlacedOrderId(order.orderId);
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
            authorizationUrl:
              typeof result.authorizationUrl === "string" ? result.authorizationUrl : undefined,
            error: result.error ?? null,
          };
        },
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="shop-option" className="text-sm font-semibold">
            {option?.kind === "colour" ? "Colour" : "Size"}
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

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">How should we get it to you?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              {
                value: "courier" as const,
                title: "Courier across Kenya",
                note: `KES ${courierFee.toLocaleString("en-KE")} flat delivery fee`,
              },
              {
                value: "pickup" as const,
                title: "Collect from our office",
                note: pickupAddress ?? "Address sent with your order confirmation",
              },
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
            <Label htmlFor="shop-name" className="text-sm font-semibold">
              Name for the order
            </Label>
            <Input id="shop-name" required value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="shop-phone" className="text-sm font-semibold">
              Phone (M-Pesa)
            </Label>
            <Input
              id="shop-phone"
              type="tel"
              required
              placeholder="07XX XXX XXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
        </div>

        {method === "courier" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="shop-town" className="text-sm font-semibold">
                Town
              </Label>
              <Input id="shop-town" required value={town} onChange={(e) => setTown(e.target.value)} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shop-address" className="text-sm font-semibold">
                Delivery address
              </Label>
              <Input id="shop-address" required value={address} onChange={(e) => setAddress(e.target.value)} className="h-11 rounded-xl" />
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card p-5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {quantity} × {option?.label}
            </span>
            <span className="tabular-nums">KES {((option?.price ?? 0) * quantity).toLocaleString("en-KE")}</span>
          </div>
          <div className="mt-2 flex justify-between">
            <span className="text-muted-foreground">Delivery</span>
            <span className="tabular-nums">{deliveryFee === 0 ? "Free" : `KES ${deliveryFee.toLocaleString("en-KE")}`}</span>
          </div>
          <div className="mt-3 flex justify-between border-t border-border pt-3 text-base font-semibold">
            <span>Total</span>
            <span className="tabular-nums">KES {total.toLocaleString("en-KE")}</span>
          </div>
        </div>

        <p className="text-xs leading-6 text-muted-foreground">
          Made to order, so this takes about {product.lead_time_days} days to prepare. Full payment is taken now. You can
          request a return within 7 days of delivery if the item is faulty.
        </p>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-12 w-full rounded-full bg-accent text-base font-semibold text-accent-foreground hover:bg-accent/90"
        >
          {isSubmitting ? "Starting…" : `Pay KES ${total.toLocaleString("en-KE")} and place order`}
        </Button>

        {payment.phase === "success" && placedOrderId && (
          <p className="text-center text-sm">
            <Link href="/orders" className="font-semibold text-accent underline underline-offset-4">
              Track your order
            </Link>
          </p>
        )}
      </form>

      <PaystackPaymentDialog
        canResend={payment.canResend}
        onResend={payment.resend}
        open={payment.phase !== "idle"}
        state={payment.phase === "idle" ? "processing" : payment.phase}
        phone={phone}
        amount={total}
        description={`${product.name} order`}
        message={paymentMessage}
        receiptNumber={payment.outcome.receiptNumber}
        canDismiss={payment.slow}
        onClose={payment.reset}
        onRetry={payment.reset}
      />
    </>
  );
}
