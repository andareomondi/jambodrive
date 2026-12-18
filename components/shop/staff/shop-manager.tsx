"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  resolveShopReturn,
  saveShopProduct,
  saveShopSettings,
  saveShopVendor,
  setShopOrderStep,
  type ShopOrderStatus,
} from "@/lib/actions/shop";
import { uploadShopPhoto } from "@/lib/shop/upload";
import { cn } from "@/lib/utils";

export interface StaffVendor {
  id: string;
  name: string;
  story: string;
  photo_url: string | null;
  active: boolean;
}

export interface StaffOption {
  id: string;
  kind: "size" | "colour";
  label: string;
  price: number;
  sort_order: number;
  active: boolean;
}

export interface StaffProduct {
  id: string;
  vendor_id: string;
  slug: string;
  name: string;
  description: string;
  photo_url: string | null;
  lead_time_days: number;
  category: string | null;
  active: boolean;
  options: StaffOption[];
}

export interface StaffOrder {
  id: string;
  product_name: string;
  option_label: string;
  vendor_name: string;
  quantity: number;
  unit_price: number;
  delivery_method: "pickup" | "courier";
  delivery_fee: number;
  total_amount: number;
  recipient_name: string;
  recipient_phone: string;
  delivery_town: string | null;
  delivery_address: string | null;
  status: ShopOrderStatus;
  tracking_number: string | null;
  delivered_at: string | null;
  payment_status: "pending" | "paid" | "failed";
  payment_failure_reason: string | null;
  return_requested_at: string | null;
  return_reason: string | null;
  return_resolution: "refund" | "exchange" | "declined" | null;
  return_closed_at: string | null;
  created_at: string;
}

const STEPS: { key: ShopOrderStatus; label: string }[] = [
  { key: "being_made", label: "Being made" },
  { key: "packed", label: "Packed" },
  { key: "dispatched", label: "Dispatched" },
  { key: "delivered", label: "Delivered or collected" },
];

const TABS = [
  { key: "orders", label: "Orders" },
  { key: "products", label: "Products" },
  { key: "vendors", label: "Vendors" },
  { key: "settings", label: "Settings" },
] as const;

type Tab = (typeof TABS)[number]["key"];

const kes = (value: number) => `KES ${value.toLocaleString("en-KE")}`;

export function ShopManager({
  vendors,
  products,
  orders,
  settings,
}: {
  vendors: StaffVendor[];
  products: StaffProduct[];
  orders: StaffOrder[];
  settings: { courierFee: number; pickupAddress: string };
}) {
  const [tab, setTab] = useState<Tab>("orders");

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header>
        <p className="text-sm text-muted-foreground">Operations</p>
        <h1 className="font-display text-4xl font-medium tracking-tight">Shop</h1>
      </header>

      <nav className="flex gap-2 overflow-x-auto border-b border-border pb-px" aria-label="Shop sections">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            aria-current={tab === item.key ? "page" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-semibold transition-colors",
              tab === item.key ? "border-accent text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "orders" && <OrdersPanel orders={orders} />}
      {tab === "products" && <ProductsPanel products={products} vendors={vendors} />}
      {tab === "vendors" && <VendorsPanel vendors={vendors} />}
      {tab === "settings" && <SettingsPanel settings={settings} />}
    </div>
  );
}

/* Orders ---------------------------------------------------------------- */

function OrdersPanel({ orders }: { orders: StaffOrder[] }) {
  const [filter, setFilter] = useState<"all" | "awaiting" | "active" | "returns">("all");

  const visible = orders.filter((order) => {
    if (filter === "awaiting") return order.payment_status !== "paid";
    if (filter === "active") return order.payment_status === "paid" && order.status !== "delivered";
    if (filter === "returns") return Boolean(order.return_requested_at && !order.return_closed_at);
    return true;
  });

  return (
    <section className="space-y-5" aria-label="Orders">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "All"],
            ["awaiting", "Awaiting payment"],
            ["active", "In progress"],
            ["returns", "Open returns"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium",
              filter === key ? "border-accent bg-accent text-accent-foreground" : "border-border hover:border-accent/50",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">No orders here.</p>
      ) : (
        visible.map((order) => <OrderRow key={order.id} order={order} />)
      )}
    </section>
  );
}

function OrderRow({ order }: { order: StaffOrder }) {
  const router = useRouter();
  const currentIndex = STEPS.findIndex((step) => step.key === order.status);
  const [nextStep, setNextStep] = useState<ShopOrderStatus>(order.status);
  const [tracking, setTracking] = useState(order.tracking_number ?? "");
  const [busy, setBusy] = useState(false);
  const paid = order.payment_status === "paid";

  const updateStep = async () => {
    setBusy(true);
    const result = await setShopOrderStep(order.id, nextStep, tracking);
    setBusy(false);
    if (!result.ok) return toast.error(result.message);
    toast.success("Order updated.");
    router.refresh();
  };

  const decide = async (resolution: "refund" | "exchange" | "declined") => {
    setBusy(true);
    const result = await resolveShopReturn(order.id, resolution);
    setBusy(false);
    if (!result.ok) return toast.error(result.message);
    toast.success("Return closed.");
    router.refresh();
  };

  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{order.vendor_name}</p>
          <h2 className="font-semibold">
            {order.product_name} · {order.option_label} × {order.quantity}
          </h2>
          <p className="text-sm text-muted-foreground">
            {order.recipient_name} · <a className="underline" href={`tel:${order.recipient_phone}`}>{order.recipient_phone}</a>
          </p>
          <p className="text-sm text-muted-foreground">
            {order.delivery_method === "courier"
              ? `Courier: ${order.delivery_town ?? ""}, ${order.delivery_address ?? ""}`
              : "Collect from office"}
          </p>
        </div>
        <div className="text-sm sm:text-right">
          <p className="font-semibold tabular-nums">{kes(order.total_amount)}</p>
          <p className={cn("text-xs", paid ? "text-emerald-700" : "text-muted-foreground")}>
            {paid ? "Paid" : order.payment_status === "failed" ? `Payment failed${order.payment_failure_reason ? `: ${order.payment_failure_reason}` : ""}` : "Awaiting payment"}
          </p>
          <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString("en-KE")}</p>
        </div>
      </div>

      {paid && (
        <div className="mt-5 space-y-3 border-t border-border pt-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor={`step-${order.id}`} className="text-xs font-semibold">
                Step (now: {STEPS[currentIndex]?.label})
              </Label>
              <select
                id={`step-${order.id}`}
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value as ShopOrderStatus)}
                className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                {STEPS.map((step, index) => (
                  <option key={step.key} value={step.key} disabled={index < currentIndex}>
                    {step.label}
                  </option>
                ))}
              </select>
            </div>
            {order.delivery_method === "courier" && (
              <div className="space-y-1.5">
                <Label htmlFor={`track-${order.id}`} className="text-xs font-semibold">
                  Courier tracking number
                </Label>
                <Input
                  id={`track-${order.id}`}
                  value={tracking}
                  onChange={(e) => setTracking(e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>
            )}
            <Button onClick={updateStep} disabled={busy || nextStep === order.status} className="h-10 rounded-full">
              Update
            </Button>
          </div>
          {order.tracking_number && (
            <p className="text-xs text-muted-foreground">Tracking: {order.tracking_number}</p>
          )}
        </div>
      )}

      {order.return_requested_at && (
        <div className="mt-5 rounded-xl bg-secondary/60 p-4 text-sm">
          <p className="font-semibold">
            Return requested {new Date(order.return_requested_at).toLocaleDateString("en-KE")}
            {order.return_resolution ? ` · ${order.return_resolution}` : ""}
          </p>
          <p className="mt-1 whitespace-pre-line text-muted-foreground">{order.return_reason}</p>
          {!order.return_closed_at && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => decide("refund")} className="rounded-full">
                Agree refund
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => decide("exchange")} className="rounded-full">
                Agree exchange
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => decide("declined")} className="rounded-full">
                Decline
              </Button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/* Products ------------------------------------------------------------------ */

interface EditableOption {
  key: string;
  id?: string;
  kind: "size" | "colour";
  label: string;
  price: string;
  active: boolean;
}

function ProductsPanel({ products, vendors }: { products: StaffProduct[]; vendors: StaffVendor[] }) {
  const [editing, setEditing] = useState<StaffProduct | "new" | null>(null);

  if (editing) {
    return (
      <ProductEditor
        product={editing === "new" ? null : editing}
        vendors={vendors}
        onDone={() => setEditing(null)}
      />
    );
  }

  return (
    <section className="space-y-5" aria-label="Products">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">{products.length} products</p>
        <Button onClick={() => setEditing("new")} disabled={vendors.length === 0} className="rounded-full">
          New product
        </Button>
      </div>
      {vendors.length === 0 && (
        <p className="text-sm text-muted-foreground">Add a vendor first, in the Vendors tab.</p>
      )}
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {products.map((product) => (
          <li key={product.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">{product.name}</p>
              <p className="text-sm text-muted-foreground">
                {vendors.find((v) => v.id === product.vendor_id)?.name ?? "No vendor"} · {product.options.filter((o) => o.active).length} options ·{" "}
                {product.lead_time_days} days · {product.active ? "Live" : "Hidden"}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setEditing(product)} className="rounded-full">
              Edit
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProductEditor({
  product,
  vendors,
  onDone,
}: {
  product: StaffProduct | null;
  vendors: StaffVendor[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [vendorId, setVendorId] = useState(product?.vendor_id ?? vendors[0]?.id ?? "");
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(product?.photo_url ?? null);
  const [leadTime, setLeadTime] = useState(String(product?.lead_time_days ?? 7));
  const [category, setCategory] = useState(product?.category ?? "");
  const [active, setActive] = useState(product?.active ?? true);
  const [options, setOptions] = useState<EditableOption[]>(
    product?.options.map((o) => ({ key: o.id, id: o.id, kind: o.kind, label: o.label, price: String(o.price), active: o.active })) ?? [
      { key: crypto.randomUUID(), kind: "size", label: "", price: "", active: true },
    ],
  );
  const [saving, setSaving] = useState(false);

  const updateOption = (key: string, patch: Partial<EditableOption>) =>
    setOptions((list) => list.map((o) => (o.key === key ? { ...o, ...patch } : o)));

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPhotoUrl(await uploadShopPhoto(file, "products"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the photo.");
    }
  };

  const save = async () => {
    setSaving(true);
    const result = await saveShopProduct({
      id: product?.id,
      vendorId,
      name,
      slug,
      description,
      photoUrl,
      leadTimeDays: Number(leadTime),
      category: category.trim() || null,
      active,
      options: options.map((o) => ({
        id: o.id,
        kind: o.kind,
        label: o.label,
        price: Number(o.price),
        active: o.active,
      })),
    });
    setSaving(false);
    if (!result.ok) return toast.error(result.message);
    toast.success("Product saved.");
    router.refresh();
    onDone();
  };

  return (
    <section className="space-y-6 rounded-2xl border border-border bg-card p-6" aria-label="Product editor">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-medium">{product ? "Edit product" : "New product"}</h2>
        <Button variant="ghost" onClick={onDone} className="rounded-full">
          Back
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="p-vendor" className="text-sm font-semibold">Vendor</Label>
          <select id="p-vendor" value={vendorId} onChange={(e) => setVendorId(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-name" className="text-sm font-semibold">Name</Label>
          <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} className="h-10 rounded-xl" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-slug" className="text-sm font-semibold">Web address (leave blank to create from the name)</Label>
          <Input id="p-slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="beaded-necklace" className="h-10 rounded-xl" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-lead" className="text-sm font-semibold">Lead time (days)</Label>
          <Input id="p-lead" type="number" min={1} max={90} value={leadTime} onChange={(e) => setLeadTime(e.target.value)} className="h-10 rounded-xl" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="p-category" className="text-sm font-semibold">Category</Label>
        <Input id="p-category" value={category} maxLength={60} placeholder="e.g. Beadwork, Leather, Home" onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-xl" />
        <p className="text-xs text-muted-foreground">Shoppers filter the shop by category. Leave blank to keep it out of the filters.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="p-desc" className="text-sm font-semibold">Description</Label>
        <textarea id="p-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-border bg-background p-3 text-sm" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="p-photo" className="text-sm font-semibold">Photo</Label>
        <div className="flex items-center gap-4">
          {photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt="" className="h-20 w-28 rounded-xl object-cover" />
          )}
          <input id="p-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPhoto(e.target.files?.[0])} className="text-sm" />
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold">Options (sizes or colours, each with its own price in KES)</p>
        {options.map((option) => (
          <div key={option.key} className="grid gap-2 sm:grid-cols-[120px_1fr_140px_auto_auto] sm:items-center">
            <select value={option.kind} onChange={(e) => updateOption(option.key, { kind: e.target.value as "size" | "colour" })} className="h-10 rounded-xl border border-border bg-background px-3 text-sm" aria-label="Option type">
              <option value="size">Size</option>
              <option value="colour">Colour</option>
            </select>
            <Input value={option.label} onChange={(e) => updateOption(option.key, { label: e.target.value })} placeholder="M, or Red" aria-label="Option label" className="h-10 rounded-xl" />
            <Input type="number" min={0} value={option.price} onChange={(e) => updateOption(option.key, { price: e.target.value })} placeholder="KES" aria-label="Price in KES" className="h-10 rounded-xl" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={option.active} onChange={(e) => updateOption(option.key, { active: e.target.checked })} />
              On sale
            </label>
            <Button variant="ghost" size="sm" onClick={() => setOptions((list) => list.filter((o) => o.key !== option.key))} className="rounded-full">
              Remove
            </Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => setOptions((list) => [...list, { key: crypto.randomUUID(), kind: "size", label: "", price: "", active: true }])} className="rounded-full">
          Add option
        </Button>
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Show this product in the shop
      </label>

      <Button onClick={save} disabled={saving} className="h-11 rounded-full px-6">
        {saving ? "Saving…" : "Save product"}
      </Button>
    </section>
  );
}

/* Vendors ----------------------------------------------------------------- */

function VendorsPanel({ vendors }: { vendors: StaffVendor[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<StaffVendor | "new" | null>(null);
  const current = editing === "new" ? null : editing;

  const [name, setName] = useState("");
  const [story, setStory] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const open = (vendor: StaffVendor | "new") => {
    setEditing(vendor);
    const v = vendor === "new" ? null : vendor;
    setName(v?.name ?? "");
    setStory(v?.story ?? "");
    setPhotoUrl(v?.photo_url ?? null);
    setActive(v?.active ?? true);
  };

  const save = async () => {
    setSaving(true);
    const result = await saveShopVendor({ id: current?.id, name, story, photoUrl, active });
    setSaving(false);
    if (!result.ok) return toast.error(result.message);
    toast.success("Vendor saved.");
    setEditing(null);
    router.refresh();
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPhotoUrl(await uploadShopPhoto(file, "vendors"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the photo.");
    }
  };

  return (
    <section className="space-y-6" aria-label="Vendors">
      {editing ? (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-medium">{current ? "Edit vendor" : "New vendor"}</h2>
            <Button variant="ghost" onClick={() => setEditing(null)} className="rounded-full">Back</Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="v-name" className="text-sm font-semibold">Name</Label>
            <Input id="v-name" value={name} onChange={(e) => setName(e.target.value)} className="h-10 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="v-story" className="text-sm font-semibold">Story (shown on product pages)</Label>
            <textarea id="v-story" rows={5} value={story} onChange={(e) => setStory(e.target.value)} className="w-full rounded-xl border border-border bg-background p-3 text-sm" />
          </div>
          <div className="flex items-center gap-4">
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="" className="h-16 w-16 rounded-full object-cover" />
            )}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onPhoto(e.target.files?.[0])} className="text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Active
          </label>
          <Button onClick={save} disabled={saving} className="h-11 rounded-full px-6">
            {saving ? "Saving…" : "Save vendor"}
          </Button>
        </div>
      ) : (
        <>
          <Button onClick={() => open("new")} className="rounded-full">New vendor</Button>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {vendors.map((vendor) => (
              <li key={vendor.id} className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="font-semibold">{vendor.name}</p>
                  <p className="text-sm text-muted-foreground">{vendor.active ? "Active" : "Hidden"}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => open(vendor)} className="rounded-full">Edit</Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/* Settings ---------------------------------------------------------------- */

function SettingsPanel({ settings }: { settings: { courierFee: number; pickupAddress: string } }) {
  const router = useRouter();
  const [courierFee, setCourierFee] = useState(String(settings.courierFee));
  const [pickupAddress, setPickupAddress] = useState(settings.pickupAddress);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const result = await saveShopSettings({ courierFee: Number(courierFee), pickupAddress });
    setSaving(false);
    if (!result.ok) return toast.error(result.message);
    toast.success("Settings saved.");
    router.refresh();
  };

  return (
    <section className="max-w-xl space-y-5 rounded-2xl border border-border bg-card p-6" aria-label="Shop settings">
      <div className="space-y-1.5">
        <Label htmlFor="s-fee" className="text-sm font-semibold">Courier delivery fee (KES, flat)</Label>
        <Input id="s-fee" type="number" min={0} value={courierFee} onChange={(e) => setCourierFee(e.target.value)} className="h-10 rounded-xl" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="s-addr" className="text-sm font-semibold">Office pickup address</Label>
        <textarea id="s-addr" rows={3} value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} className="w-full rounded-xl border border-border bg-background p-3 text-sm" />
      </div>
      <Button onClick={save} disabled={saving} className="h-11 rounded-full px-6">
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </section>
  );
}
