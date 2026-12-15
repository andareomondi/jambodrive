"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Command, CreditCard, LayoutDashboard, MapPin, Plane, Search, ShieldCheck, CarFront } from "lucide-react";
import { surfaceUrl } from "@/lib/routing/surfaces";

const actions = [
  { title: "Browse available cars", detail: "Find a car for your next trip", href: surfaceUrl("cars"), icon: CarFront },
  { title: "Find a tour", detail: "Explore destinations across Kenya", href: surfaceUrl("tours"), icon: MapPin },
  { title: "Check airport pickups", detail: "View or plan airport transfers", href: surfaceUrl("airport"), icon: Plane },
  { title: "Open my dashboard", detail: "Bookings, payments and requests", href: "/dashboard", icon: LayoutDashboard },
  { title: "Payment and support", detail: "Get help with Paystack or a booking", href: "/contact", icon: CreditCard },
  { title: "Sign in", detail: "Access your Cosmara account", href: "/auth/login", icon: ShieldCheck },
];

export function CommandBar() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const needle = query.toLowerCase().trim();
    if (!needle) return actions;
    return actions.filter((action) => `${action.title} ${action.detail}`.toLowerCase().includes(needle));
  }, [query]);

  const choose = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open quick navigation"
        className="fixed bottom-5 left-5 z-40 hidden h-11 items-center gap-2 rounded-full border border-border bg-card/90 px-3 text-sm text-muted-foreground shadow-lg backdrop-blur-md transition-colors hover:border-accent/50 hover:text-foreground md:flex"
      >
        <Search className="h-4 w-4" />
        <span className="sr-only">Quick navigation</span>
        <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">/</kbd>
      </button>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-[18vh] z-[91] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Command className="h-5 w-5 text-accent" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Where do you want to go?"
                className="h-10 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
              <kbd className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground">Esc</kbd>
            </div>

            <div className="max-h-[420px] overflow-y-auto overscroll-contain p-2">
              {filtered.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.title}
                    type="button"
                    onClick={() => choose(action.href)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10">
                      <Icon className="h-5 w-5 text-accent" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-foreground">{action.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{action.detail}</span>
                    </span>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">No matching actions</p>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
