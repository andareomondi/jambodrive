"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import type { LucideIcon } from "lucide-react";
import {
  CarFront,
  Clock,
  CreditCard,
  FileText,
  Gift,
  HandCoins,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Plane,
  Search,
  ShoppingBag,
  Store,
} from "lucide-react";
import { rank, sanitizeRemoteTerm } from "@/lib/command/search";
import { apiRequest } from "@/lib/api/browser";
import { signOut } from "@/lib/auth/client";
import type { Car } from "@/types";
import { surfaceUrl } from "@/lib/routing/surfaces";

type Group = "Recent" | "Cars" | "Pages" | "Partners" | "Account" | "Help";

interface Item {
  id: string;
  group: Group;
  title: string;
  detail: string;
  keywords?: string;
  icon: LucideIcon;
  href?: string;
  image?: string | null;
  /** Runs instead of navigating, for example signing out. */
  run?: () => void | Promise<void>;
}

interface RecentEntry {
  id: string;
  title: string;
  detail: string;
  href: string;
}

const RECENT_KEY = "cosmara-command-recent";
const RECENT_LIMIT = 5;
const GROUP_ORDER: Group[] = ["Recent", "Cars", "Pages", "Partners", "Account", "Help"];

const KES = (amount: number) => `KSh ${Math.round(amount).toLocaleString("en-KE")}`;

function readRecent(): RecentEntry[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as RecentEntry[]) : [];
    return Array.isArray(parsed) ? parsed.slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

function writeRecent(entries: RecentEntry[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(entries.slice(0, RECENT_LIMIT)));
  } catch {
    // Private browsing or full storage: recents are a convenience, so skip silently.
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName) || element.isContentEditable;
}

/** Shows the scrollbar when the pointer is within 24px of the element's right edge. */
function revealNearEdge(event: React.MouseEvent<HTMLElement>) {
  const element = event.currentTarget;
  const { right } = element.getBoundingClientRect();
  element.dataset.reveal = String(event.clientX > right - 24);
}

/** Briefly shows the scrollbar while the list is scrolled, then hides it again. */
function flashScrollbar(element: HTMLElement) {
  element.dataset.reveal = "true";
  window.clearTimeout(Number(element.dataset.hideTimer) || undefined);
  element.dataset.hideTimer = String(
    window.setTimeout(() => {
      element.dataset.reveal = "false";
    }, 900),
  );
}

function CommandPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  const [recent] = useState<RecentEntry[]>(() => (typeof window === "undefined" ? [] : readRecent()));
  const [carResult, setCarResult] = useState<{ term: string; items: Item[] } | null>(null);

  const term = sanitizeRemoteTerm(query);

  // Who is signed in, for the account actions. Loaded once, when the panel mounts.
  useEffect(() => {
    let cancelled = false;
    apiRequest("/auth/me/")
      .then(() => {
        if (!cancelled) setSignedIn(true);
      })
      .catch(() => {
        if (!cancelled) setSignedIn(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Live car search, debounced. A result is shown only for the term it was fetched for.
  useEffect(() => {
    if (term.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let cars: Car[] = [];
      try {
        cars = await apiRequest<Car[]>(`/cars/?q=${encodeURIComponent(term)}`);
      } catch {
        cars = [];
      }
      if (cancelled) return;
      setCarResult({
        term,
        items: cars.slice(0, 6).map((car) => ({
          id: `car-${car.id}`,
          group: "Cars" as const,
          title: `${car.name} ${car.model}`.trim(),
          detail: `${KES(car.price)} per day${car.available === false ? " · currently unavailable" : ""}`,
          keywords: `${car.type ?? ""}`,
          icon: CarFront,
          image: car.image,
          href: surfaceUrl("cars", `/${car.id}`),
        })),
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [term]);

  const cars = useMemo<Item[]>(
    () => (term.length >= 2 && carResult?.term === term ? carResult.items : []),
    [term, carResult],
  );
  const searching = term.length >= 2 && carResult?.term !== term;

  const staticItems = useMemo<Item[]>(() => {
    const pages: Item[] = [
      { id: "cars", group: "Pages", title: "Browse cars", detail: "Every car available for hire", keywords: "rent hire vehicles suv sedan", icon: CarFront, href: surfaceUrl("cars") },
      { id: "tours", group: "Pages", title: "Tours", detail: "Explore destinations across Kenya", keywords: "safari trips travel holiday", icon: MapPin, href: surfaceUrl("tours") },
      { id: "airport", group: "Pages", title: "Airport pickups", detail: "Plan an airport transfer", keywords: "transfer jkia pickup arrival", icon: Plane, href: surfaceUrl("airport") },
      { id: "weddings", group: "Pages", title: "Weddings and events", detail: "Cars for weddings and special events", keywords: "wedding event decor", icon: Gift, href: surfaceUrl("weddings") },
      { id: "gallery", group: "Pages", title: "Gallery", detail: "Photos from recent hires and events", keywords: "photos pictures", icon: ImageIcon, href: surfaceUrl("gallery") },
      { id: "shop", group: "Pages", title: "Shop", detail: "Products and accessories", keywords: "buy order store", icon: ShoppingBag, href: surfaceUrl("shop") },
      { id: "partners", group: "Partners", title: "Offer your car", detail: "Earn a daily payout with Cosmara", keywords: "partner list my car earn owner", icon: HandCoins, href: "/partners" },
      { id: "partner-apply", group: "Partners", title: "Start a partner application", detail: "Add your car(s) for review", keywords: "apply partner onboard", icon: Store, href: "/dashboard/partner/apply" },
      { id: "faq", group: "Help", title: "FAQ", detail: "Answers about bookings, payments and cars", keywords: "help questions support how", icon: HelpCircle, href: "/faq" },
      { id: "contact", group: "Help", title: "Contact and payment support", detail: "Get help with a booking or payment", keywords: "support help paystack mpesa problem", icon: CreditCard, href: "/contact" },
      { id: "terms", group: "Help", title: "Terms", detail: "Terms of hire and use", keywords: "legal conditions", icon: FileText, href: "/terms" },
    ];

    const account: Item[] = signedIn
      ? [
          { id: "dashboard", group: "Account", title: "My dashboard", detail: "Bookings, payments and requests", keywords: "bookings account profile reviews", icon: LayoutDashboard, href: "/dashboard" },
          { id: "bookings", group: "Account", title: "My bookings", detail: "See and manage your bookings", keywords: "reservations trips upcoming", icon: Clock, href: "/dashboard" },
          { id: "partner-dashboard", group: "Account", title: "Partner dashboard", detail: "Your cars and their bookings", keywords: "earnings payouts my cars", icon: LayoutDashboard, href: "/dashboard/partner" },
          {
            id: "sign-out",
            group: "Account",
            title: "Sign out",
            detail: "Leave your Cosmara account",
            keywords: "logout log out leave",
            icon: LogOut,
            run: async () => {
              await signOut();
              router.refresh();
              router.push("/");
            },
          },
        ]
      : [{ id: "sign-in", group: "Account", title: "Sign in", detail: "Access your Cosmara account", keywords: "login account", icon: LogIn, href: "/auth/login" }];

    return [...pages, ...account];
  }, [router, signedIn]);

  const recentItems = useMemo<Item[]>(
    () =>
      recent.map((entry) => ({
        id: `recent-${entry.id}`,
        group: "Recent" as const,
        title: entry.title,
        detail: entry.detail,
        icon: Clock,
        href: entry.href,
      })),
    [recent],
  );

  // Flat, ordered list used for keyboard navigation.
  const visible = useMemo<Item[]>(() => {
    if (!term) {
      const frequent = staticItems.filter((item) => item.group === "Pages" || item.group === "Account").slice(0, 5);
      return [...recentItems, ...frequent, ...staticItems.filter((item) => !frequent.includes(item))];
    }
    return [...cars, ...rank(staticItems, term).filter((item) => item.group !== "Cars")];
  }, [term, staticItems, recentItems, cars]);

  const grouped = useMemo(() => {
    const groups = new Map<Group, Item[]>();
    for (const item of visible) {
      const list = groups.get(item.group) ?? [];
      list.push(item);
      groups.set(item.group, list);
    }
    return GROUP_ORDER.filter((group) => groups.has(group)).map((group) => ({ group, items: groups.get(group)! }));
  }, [visible]);

  useEffect(() => {
    document.getElementById(`cmd-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = async (item: Item) => {
    onClose();
    if (item.run) {
      await item.run();
      return;
    }
    if (!item.href) return;
    const entry: RecentEntry = { id: item.id, title: item.title, detail: item.detail, href: item.href };
    writeRecent([entry, ...readRecent().filter((existing) => existing.id !== entry.id)]);
    router.push(item.href);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (visible.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % visible.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index - 1 + visible.length) % visible.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = visible[active];
      if (item) void choose(item);
    }
  };

  return (
    <>
      <Dialog.Title className="sr-only">Search and navigate Cosmara</Dialog.Title>
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Search className="h-5 w-5 shrink-0 text-accent" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-listbox"
          aria-autocomplete="list"
          aria-activedescendant={visible[active] ? `cmd-option-${active}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onInputKeyDown}
          placeholder="Search cars, pages or actions"
          className="h-10 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        {searching ? <span className="text-xs text-muted-foreground">Searching…</span> : null}
        <kbd className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground">Esc</kbd>
      </div>

      <div
        id="cmd-listbox"
        role="listbox"
        data-reveal="false"
        onMouseMove={(event) => revealNearEdge(event)}
        onMouseLeave={(event) => {
          event.currentTarget.dataset.reveal = "false";
        }}
        onScroll={(event) => flashScrollbar(event.currentTarget)}
        className="edge-scrollbar flex-1 overflow-y-auto overscroll-contain p-2"
      >
        {grouped.map(({ group, items }) => (
          <div key={group} className="mb-2">
            <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</p>
            {items.map((item) => {
              const index = visible.indexOf(item);
              const Icon = item.icon;
              const isActive = index === active;
              const isCurrent = item.href !== undefined && item.href === pathname;
              return (
                <button
                  key={item.id}
                  id={`cmd-option-${index}`}
                  role="option"
                  aria-selected={isActive}
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => void choose(item)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${isActive ? "bg-muted" : ""}`}
                >
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt="" className="h-10 w-14 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10">
                      <Icon className="h-5 w-5 text-accent" aria-hidden />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <span className="truncate">{item.title}</span>
                      {isCurrent ? <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] text-accent">You are here</span> : null}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.detail}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
        {visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            Nothing matches “{query.trim()}”. Try a car name, a page, or “contact”.
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
        <span>
          <kbd className="rounded border px-1">↑</kbd> <kbd className="rounded border px-1">↓</kbd> to move ·{" "}
          <kbd className="rounded border px-1">Enter</kbd> to open
        </span>
        <span className="hidden sm:inline">
          <kbd className="rounded border px-1">Ctrl</kbd>+<kbd className="rounded border px-1">K</kbd> anywhere
        </span>
      </div>
    </>
  );
}

export function CommandBar() {
  const [open, setOpen] = useState(false);

  // "/" or Ctrl/⌘ + K opens the bar, unless the person is typing in a field.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
        return;
      }
      if (event.key === "/" && !isTypingTarget(event.target) && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open quick search and navigation"
        className="fixed bottom-5 left-5 z-40 flex h-11 items-center gap-2 rounded-full border border-border bg-card/90 px-3 text-sm text-muted-foreground shadow-lg backdrop-blur-md transition-colors hover:border-accent/50 hover:text-foreground"
      >
        <Search className="h-4 w-4" />
        <span className="hidden md:inline">Search</span>
        <kbd className="hidden rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] md:inline">/</kbd>
      </button>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-[12vh] z-[91] flex max-h-[76vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            {open ? <CommandPanel onClose={() => setOpen(false)} /> : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
