"use client";

import Link from "next/link";
import {
  createElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Briefcase,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { listedServices, type ServiceKey } from "@/lib/platform/registry";
import { serviceIcon } from "@/components/platform/service-icons";
import { CONTACT } from "@/lib/platform/nav";
import { surfaceUrl } from "@/lib/routing/surfaces";

/**
 * Disclosure menus for the navbar, following the W3C "disclosure navigation" pattern:
 * plain buttons with aria-expanded and aria-controls, no menu roles. Escape closes the
 * panel and returns focus to its button; tabbing out or clicking elsewhere closes it too.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

function ServiceGlyph({ name, className }: { name: string; className?: string }) {
  return createElement(serviceIcon(name), { className, "aria-hidden": true });
}

function useDismiss(
  open: boolean,
  wrapRef: RefObject<HTMLElement | null>,
  buttonRef: RefObject<HTMLElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) close();
    };
    const onFocusIn = (e: FocusEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const hadFocus = wrapRef.current?.contains(document.activeElement) ?? false;
      close();
      if (hadFocus) buttonRef.current?.focus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, wrapRef, buttonRef, close]);
}

/* -------------------------------------------------------------------------- */
/* Desktop: services panel                                                     */
/* -------------------------------------------------------------------------- */

interface MenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Class for the trigger button, so the navbar controls its light/dark state. */
  triggerClass: string;
}

export function ServicesMenu({
  open,
  onOpenChange,
  triggerClass,
  current,
}: MenuProps & { current: ServiceKey | null }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hoverOpened = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = useId();
  const reduceMotion = useReducedMotion();

  const close = useCallback(() => {
    hoverOpened.current = false;
    onOpenChange(false);
  }, [onOpenChange]);

  useDismiss(open, wrapRef, buttonRef, close);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  // Hover is a convenience for mouse users only. Click and keyboard always work.
  const handleEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (!open) {
      hoverOpened.current = true;
      onOpenChange(true);
    }
  };
  const handleLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(close, 180);
  };
  const handleClick = () => {
    // A click right after a hover-open should keep the panel, not flip it shut.
    if (open && hoverOpened.current) {
      hoverOpened.current = false;
      return;
    }
    onOpenChange(!open);
  };

  const services = listedServices();

  return (
    <div
      ref={wrapRef}
      className="flex h-full items-center"
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={handleClick}
        className={triggerClass}
      >
        Services
        <ChevronDown
          aria-hidden
          className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            initial={reduceMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="absolute inset-x-0 top-full z-50 px-4 pt-2 sm:px-6 lg:px-8"
          >
            <div className="mx-auto max-w-7xl">
              <div className="rounded-3xl border border-border bg-background/95 p-3 shadow-2xl shadow-black/15 backdrop-blur-2xl">
                <ul className="grid gap-1 md:grid-cols-2 xl:grid-cols-3">
                  {services.map((service) => {
                    const isCurrent = service.key === current;
                    const live = service.status === "live";
                    const body = (
                      <>
                        <span
                          className={cn(
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent transition-colors",
                            live && "group-hover:bg-accent group-hover:text-accent-foreground",
                            isCurrent && "bg-accent text-accent-foreground",
                          )}
                        >
                          <ServiceGlyph name={service.icon} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="font-display flex items-center gap-2 text-lg font-semibold leading-tight text-foreground">
                            {service.name}
                            {!live && (
                              <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-[11px] font-medium text-muted-foreground">
                                Soon
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                            {service.tagline}
                          </span>
                        </span>
                      </>
                    );
                    return (
                      <li key={service.key}>
                        {live ? (
                          <Link
                            href={surfaceUrl(service.key)}
                            prefetch={false}
                            onClick={close}
                            aria-current={isCurrent ? "location" : undefined}
                            className={cn(
                              "group flex items-center gap-3.5 rounded-2xl p-3 transition-colors hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                              isCurrent && "bg-accent/10",
                            )}
                          >
                            {body}
                          </Link>
                        ) : (
                          <div className="group flex items-center gap-3.5 rounded-2xl p-3 opacity-70">
                            {body}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 pb-1 pt-3 text-sm">
                  <Link
                    href={surfaceUrl("main", "/#services")}
                    onClick={close}
                    className="font-semibold text-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    See all services
                  </Link>
                  <div className="flex items-center gap-4 text-muted-foreground">
                    <a
                      href={CONTACT.whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <MessageCircle aria-hidden className="h-4 w-4" />
                      WhatsApp
                    </a>
                    <a
                      href={`tel:${CONTACT.phone}`}
                      className="inline-flex items-center gap-1.5 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <Phone aria-hidden className="h-4 w-4" />
                      {CONTACT.phoneLabel}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Desktop: account menu                                                       */
/* -------------------------------------------------------------------------- */

export function AccountMenu({
  open,
  onOpenChange,
  triggerClass,
  name,
  isAdmin,
  isFacilitator,
  onLogout,
}: MenuProps & {
  name: string;
  isAdmin: boolean;
  isFacilitator: boolean;
  onLogout: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const reduceMotion = useReducedMotion();
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  useDismiss(open, wrapRef, buttonRef, close);

  const itemClass =
    "group flex items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  const iconClass =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent group-hover:bg-accent group-hover:text-accent-foreground";

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className={triggerClass}
      >
        <UserRound aria-hidden className="h-4 w-4" />
        <span className="max-w-[8rem] truncate">{name}</span>
        <ChevronDown
          aria-hidden
          className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-border bg-background/95 p-2 shadow-2xl shadow-black/15 backdrop-blur-2xl"
          >
            <Link
              href={surfaceUrl("main", "/dashboard")}
              prefetch={false}
              onClick={close}
              className={itemClass}
            >
              <span className={iconClass}>
                <LayoutDashboard aria-hidden className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-foreground">My dashboard</span>
                <span className="block text-xs text-muted-foreground">Bookings, orders and profile</span>
              </span>
            </Link>
            <Link
              href={surfaceUrl("main", "/dashboard/partner")}
              prefetch={false}
              onClick={close}
              className={itemClass}
            >
              <span className={iconClass}>
                <LayoutDashboard aria-hidden className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-foreground">Partner dashboard</span>
                <span className="block text-xs text-muted-foreground">Your cars and their bookings</span>
              </span>
            </Link>

            {isAdmin && (
              <Link href={surfaceUrl("admin")} prefetch={false} onClick={close} className={itemClass}>
                <span className={iconClass}>
                  <ShieldCheck aria-hidden className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">Admin</span>
                  <span className="block text-xs text-muted-foreground">Superuser controls</span>
                </span>
              </Link>
            )}

            {isFacilitator && (
              <Link href={surfaceUrl("facilitator")} prefetch={false} onClick={close} className={itemClass}>
                <span className={iconClass}>
                  <Briefcase aria-hidden className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">Facilitator</span>
                  <span className="block text-xs text-muted-foreground">Operations and bookings</span>
                </span>
              </Link>
            )}

            <div className="my-1.5 border-t border-border" />
            <button type="button" onClick={onLogout} className={cn(itemClass, "w-full")}>
              <span className={iconClass}>
                <LogOut aria-hidden className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">Log out</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mobile: services accordion                                                  */
/* -------------------------------------------------------------------------- */

/** Open by default: a hamburger is the least discoverable control, so the drawer leads with the services. */
export function MobileServices({
  current,
  onNavigate,
}: {
  current: ServiceKey | null;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(true);
  const panelId = useId();
  const services = listedServices();

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="font-display flex min-h-12 w-full items-center justify-between rounded-2xl px-4 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        Services
        <ChevronDown
          aria-hidden
          className={cn("h-5 w-5 text-muted-foreground transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      <div id={panelId} hidden={!open}>
        <ul className="mt-1 flex flex-col gap-0.5">
          {services.map((service) => {
            const isCurrent = service.key === current;
            const live = service.status === "live";
            const body = (
              <>
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent",
                    isCurrent && "bg-accent text-accent-foreground",
                  )}
                >
                  <ServiceGlyph name={service.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-semibold leading-tight text-foreground">
                    {service.name}
                    {!live && <span className="ml-2 text-xs font-medium text-muted-foreground">Soon</span>}
                  </span>
                  <span className="block text-sm leading-snug text-muted-foreground">{service.tagline}</span>
                </span>
              </>
            );
            return (
              <li key={service.key}>
                {live ? (
                  <Link
                    href={surfaceUrl(service.key)}
                    prefetch={false}
                    onClick={onNavigate}
                    aria-current={isCurrent ? "location" : undefined}
                    className={cn(
                      "flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                      isCurrent && "bg-accent/10",
                    )}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2 opacity-70">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
        <Link
          href={surfaceUrl("main", "/#services")}
          onClick={onNavigate}
          className="mt-1 flex min-h-11 items-center rounded-2xl px-4 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          See all services
        </Link>
      </div>
    </div>
  );
}
