"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { runCustomerAction } from "@/lib/actions/run-customer-action";
import { requestShopReturn } from "@/lib/actions/shop";
import type { ShopOrderRow, ShopStep } from "@/lib/services/shop";

const STEPS: { key: ShopStep; label: string }[] = [
  { key: "being_made", label: "Being made" },
  { key: "packed", label: "Packed" },
  { key: "dispatched", label: "Dispatched" },
  { key: "delivered", label: "Delivered or collected" },
];

const RETURN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const PAYMENT_LABEL: Record<ShopOrderRow["payment_status"], string> = {
  pending: "Waiting for payment",
  paid: "Paid",
  failed: "Payment failed",
};

const RESOLUTION_LABEL: Record<NonNullable<ShopOrderRow["return_resolution"]>, string> = {
  refund: "Refund agreed",
  exchange: "Exchange agreed",
  declined: "Return not accepted",
};

export function OrderCard({ order }: { order: ShopOrderRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [now] = useState(() => Date.now());

  const total = order.total_amount.toLocaleString("en-KE");
  const currentIndex = STEPS.findIndex((step) => step.key === order.status);
  const deliveredAt = order.delivered_at ? new Date(order.delivered_at).getTime() : null;
  const canReturn =
    order.payment_status === "paid" &&
    order.status === "delivered" &&
    deliveredAt !== null &&
    now - deliveredAt <= RETURN_WINDOW_MS &&
    !order.return_requested_at;
  const daysLeft = deliveredAt ? Math.max(0, Math.ceil((deliveredAt + RETURN_WINDOW_MS - now) / 86_400_000)) : 0;

  const submitReturn = async () => {
    setSubmitting(true);
    const ok = await runCustomerAction(() => requestShopReturn(order.id, reason));
    setSubmitting(false);
    if (ok) {
      toast.success("Return requested. We will be in touch within two working days.");
      setOpen(false);
      router.refresh();
    }
  };

  return (
    <article className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-7">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="mt-1 text-lg font-semibold">
            {order.items.length === 1 ? order.items[0].product_name : `${order.items.length} items`}
          </h2>
          <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
            {order.items.map((item) => (
              <li key={item.id}>
                {item.product_name} · {item.option_label} × {item.quantity}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-sm font-medium">KES {total}</p>
        </div>
        <span className="text-sm font-medium text-muted-foreground">{PAYMENT_LABEL[order.payment_status]}</span>
      </div>

      {order.payment_status === "paid" ? (
        <ol className="mt-6 grid gap-3 sm:grid-cols-4" aria-label="Order progress">
          {STEPS.map((step, index) => {
            const done = index <= currentIndex;
            return (
              <li key={step.key} className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 shrink-0 rounded-full border-2 ${done ? "border-accent bg-accent" : "border-border bg-background"}`}
                />
                <span className={`text-sm ${done ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">
          {order.payment_failure_reason ?? "Complete payment to start on this order."}
        </p>
      )}

      {order.tracking_number && (
        <p className="mt-5 text-sm">
          Courier tracking number: <span className="font-semibold tabular-nums">{order.tracking_number}</span>
        </p>
      )}
      {order.payment_status === "paid" && order.status !== "delivered" && (
        <p className="mt-3 text-xs text-muted-foreground">
          {order.delivery_method === "courier"
            ? `Courier to ${order.delivery_town ?? "your town"}.`
            : "Collect from our office once we mark it ready."}{" "}
          Made to order, about {order.lead_time_days} days.
        </p>
      )}

      {order.return_requested_at && (
        <p className="mt-5 rounded-2xl bg-secondary/60 p-4 text-sm">
          Return requested.{" "}
          {order.return_resolution
            ? RESOLUTION_LABEL[order.return_resolution]
            : "We are reviewing it and will be in touch."}
        </p>
      )}

      {canReturn && !open && (
        <div className="mt-5">
          <Button variant="outline" onClick={() => setOpen(true)} className="rounded-full">
            Report a fault ({daysLeft} {daysLeft === 1 ? "day" : "days"} left)
          </Button>
        </div>
      )}

      {canReturn && open && (
        <div className="mt-5 space-y-3">
          <label htmlFor={`return-${order.id}`} className="text-sm font-semibold">
            What is wrong with the item?
          </label>
          <textarea
            id={`return-${order.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={1000}
            className="w-full rounded-xl border border-border bg-background p-3 text-sm"
            placeholder="For example: the zip broke on the first use."
          />
          <div className="flex gap-2">
            <Button onClick={submitReturn} disabled={submitting} className="rounded-full">
              {submitting ? "Sending…" : "Send return request"}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-full">
              Cancel
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}
