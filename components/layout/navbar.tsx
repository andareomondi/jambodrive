"use client";

import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  Menu,
  X,
  ArrowUpRight,
  Briefcase,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Phone,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { User } from "@supabase/supabase-js";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { SERVICES } from "@/lib/platform/registry";
import {
  CONTACT,
  currentService,
  firstName,
  primaryAction,
  type NavAction,
} from "@/lib/platform/nav";
import { cartCount, useCart } from "@/lib/shop/cart";
import { AccountMenu, MobileServices, ServicesMenu } from "@/components/layout/nav-menus";

/** Staff and shop subdomains have no hero image, so the navbar never floats over their content. */
const NON_HERO_SUBDOMAINS = new Set(["shop", "admin", "facilitator"]);
const noopSubscribe = () => () => {};

const TRANSPARENT_ROUTES = new Set([
  "/",
  "/tours",
  "/wedding-events",
  "/airport-pickup",
  "/auth/login",
  "/auth/error",
  "/auth/sign-up",
  "/auth/sign-up-success",
  "/auth/forgot-password",
  "/auth/update-password",
]);

type MenuName = "services" | "account";

/** The page's one primary action: a booking link, or the cart inside the shop. */
function ActionButton({
  action,
  size,
  onNavigate,
}: {
  action: NavAction;
  size: "bar" | "compact" | "drawer";
  onNavigate: () => void;
}) {
  const count = cartCount(useCart());
  const sizeClass = {
    bar: "h-10 px-5 text-sm",
    compact: "h-10 px-3.5 text-sm",
    drawer: "h-12 w-full text-base",
  }[size];

  return (
    <Button
      asChild
      className={cn(
        "rounded-full bg-accent font-bold text-accent-foreground shadow-lg shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-accent/30 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
        sizeClass,
      )}
    >
      {action.kind === "cart" ? (
        <Link
          href={action.href}
          onClick={onNavigate}
          aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
        >
          <ShoppingBag aria-hidden className="h-4 w-4" />
          Cart
          {count > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-foreground px-1.5 text-xs font-semibold tabular-nums text-accent">
              {count}
            </span>
          )}
        </Link>
      ) : (
        <Link href={action.href} onClick={onNavigate}>
          {action.label}
          <ArrowUpRight aria-hidden className="ml-0.5 h-4 w-4 max-[380px]:hidden" />
        </Link>
      )}
    </Button>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState<MenuName | null>(null);

  const navRef = useRef<HTMLElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const applySession = async (currentUser: User | null) => {
      if (!active) return;
      setUser((prevUser) =>
        prevUser?.id === currentUser?.id ? prevUser : currentUser,
      );
      if (!currentUser) {
        setRole(null);
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", currentUser.id)
        .single();
      if (active) setRole(data?.role ?? "customer");
    };

    supabase.auth.getSession().then(async ({ data }) => {
      await applySession(data.session?.user ?? null);
      if (active) setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 4);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // While the mobile drawer is open the page behind it stays put, and Escape closes it.
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const hadFocus = navRef.current?.contains(document.activeElement) ?? false;
      setIsOpen(false);
      if (hadFocus) toggleRef.current?.focus();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const closeAll = useCallback(() => {
    setIsOpen(false);
    setMenu(null);
  }, []);

  // Each menu reports its own open state; closing one never closes another that opened meanwhile.
  const setServicesOpen = useCallback(
    (open: boolean) => setMenu((prev) => (open ? "services" : prev === "services" ? null : prev)),
    [],
  );
  const setAccountOpen = useCallback(
    (open: boolean) => setMenu((prev) => (open ? "account" : prev === "account" ? null : prev)),
    [],
  );

  const handleLogout = useCallback(async () => {
    const supabase = createClient();
    try {
      await supabase.auth.signOut();
      closeAll();
      toast.success("Logged out successfully!");
    } catch {
      toast.error("Error logging out. Please try again.");
    }
  }, [closeAll]);

  const isLoggedIn = !!user;
  const isAdmin = role === "super_admin" || role === "admin";
  const isFacilitator = role === "facilitator" || isAdmin;
  const accountName = user ? firstName(user) : "";

  // The host decides which service we are in. Null until the page hydrates, so the
  // service label and action never flash the hub's version first.
  const hostLabel = useSyncExternalStore<string | null>(
    noopSubscribe,
    () => window.location.hostname.split(".")[0],
    () => null,
  );
  const hydrated = hostLabel !== null;
  const service = hostLabel !== null ? currentService(hostLabel, pathname) : null;
  const action = hydrated ? primaryAction(service) : null;

  // Only hero hosts get the floating navbar.
  const onHeroHost = !NON_HERO_SUBDOMAINS.has(hostLabel ?? "");
  const isTransparentRoute = TRANSPARENT_ROUTES.has(pathname) && onHeroHost;
  const raised = scrolled || isOpen || menu !== null;
  const transparentOverlay = isTransparentRoute && !raised;

  const linkClass = cn(
    "font-display inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-base font-semibold tracking-wide text-foreground/85 transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    transparentOverlay && "text-white/90 hover:bg-white/12 hover:text-white",
  );
  const activeLinkClass = "bg-foreground/5 text-foreground";

  const accountTriggerClass = cn(
    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold text-foreground/85 transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    transparentOverlay && "text-white/90 hover:bg-white/12 hover:text-white",
  );

  const drawerRowClass =
    "flex min-h-12 items-center gap-3 rounded-2xl px-4 text-base font-semibold text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className={cn(
        "left-0 right-0 z-50 border-b backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300",
        isTransparentRoute
          ? raised
            ? "fixed top-0 border-border bg-background/90 shadow-sm shadow-black/5"
            : "absolute top-0 border-transparent bg-transparent shadow-none backdrop-blur-none"
          : cn(
              "sticky top-0",
              scrolled
                ? "border-border bg-background/90 shadow-sm shadow-black/5"
                : "border-border/60 bg-background/80",
            ),
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-[4.5rem] items-center gap-3 lg:gap-4">
          {/* Logo, with the service you are in */}
          <div className="flex min-w-0 shrink-0 items-center gap-3">
            <Link
              href={surfaceUrl("main")}
              onClick={closeAll}
              aria-label="Cosmara home"
              className="group flex shrink-0 items-center gap-2.5 rounded-full pr-2 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:gap-3 sm:pr-3"
            >
              <AppImage
                src="/favicon.ico"
                alt=""
                width={38}
                height={38}
                className="h-9 w-9 rounded-full border border-transparent ring-1 ring-white/15 sm:h-[38px] sm:w-[38px]"
                priority
              />
              <span
                className={cn(
                  "font-display text-xl font-semibold tracking-wide text-foreground sm:text-[1.75rem]",
                  transparentOverlay && "text-white",
                )}
              >
                Cosmara
              </span>
            </Link>

            {service && (
              <Link
                href={surfaceUrl(service)}
                onClick={closeAll}
                className={cn(
                  "font-display hidden items-center gap-3 rounded-full text-lg font-medium tracking-wide text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:inline-flex",
                  transparentOverlay && "text-white/75 hover:text-white",
                )}
              >
                <span
                  aria-hidden
                  className={cn("h-5 w-px bg-border", transparentOverlay && "bg-white/35")}
                />
                {SERVICES[service].name}
              </Link>
            )}
          </div>

          {/* Desktop: services panel, shop, contact */}
          <div className="hidden h-full items-center gap-1 lg:flex">
            <ServicesMenu
              open={menu === "services"}
              onOpenChange={setServicesOpen}
              triggerClass={linkClass}
              current={service}
            />
            <Link
              href={surfaceUrl("shop")}
              onClick={closeAll}
              prefetch={false}
              aria-current={service === "shop" ? "page" : undefined}
              className={cn(linkClass, service === "shop" && !transparentOverlay && activeLinkClass)}
            >
              Shop
            </Link>
            <Link
              href={surfaceUrl("main", "/partners")}
              onClick={closeAll}
              prefetch={false}
              aria-current={pathname === "/partners" ? "page" : undefined}
              className={cn(linkClass, pathname === "/partners" && !transparentOverlay && activeLinkClass)}
            >
              Partners
            </Link>
            <Link
              href={surfaceUrl("main", "/contact")}
              onClick={closeAll}
              prefetch={false}
              aria-current={pathname === "/contact" ? "page" : undefined}
              className={cn(linkClass, pathname === "/contact" && !transparentOverlay && activeLinkClass)}
            >
              Contact
            </Link>
          </div>

          {/* Desktop: account and primary action */}
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            {!authReady ? (
              <div aria-hidden className="h-9 w-28" />
            ) : isLoggedIn ? (
              <AccountMenu
                open={menu === "account"}
                onOpenChange={setAccountOpen}
                triggerClass={accountTriggerClass}
                name={accountName}
                isAdmin={isAdmin}
                isFacilitator={isFacilitator}
                onLogout={handleLogout}
              />
            ) : (
              <Link
                href={surfaceUrl("main", "/auth/login")}
                prefetch={false}
                className={accountTriggerClass}
              >
                Sign in
              </Link>
            )}
            {!hydrated ? (
              <div aria-hidden className="h-10 w-28" />
            ) : (
              action && <ActionButton action={action} size="bar" onNavigate={closeAll} />
            )}
          </div>

          {/* Mobile: the action stays visible, the rest lives in the drawer */}
          <div className="ml-auto flex items-center gap-2 lg:hidden">
            {action && !isOpen && (
              <ActionButton action={action} size="compact" onNavigate={closeAll} />
            )}
            <button
              ref={toggleRef}
              type="button"
              onClick={() => {
                setMenu(null);
                setIsOpen((v) => !v);
              }}
              className={cn(
                "inline-flex h-11 w-11 items-center justify-center rounded-full border shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                transparentOverlay
                  ? "border-white/25 bg-black/35 text-white backdrop-blur-xl hover:border-white/45 hover:bg-black/50"
                  : "border-border bg-background/70 text-foreground backdrop-blur-xl hover:border-accent/50 hover:bg-accent/10 hover:text-accent",
              )}
              aria-label={isOpen ? "Close menu" : "Open menu"}
              aria-expanded={isOpen}
              aria-controls="mobile-nav"
            >
              {isOpen ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              id="mobile-nav"
              key="mobile-nav"
              initial={reduceMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden lg:hidden"
            >
              <div className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain pb-24 pt-2">
                <div className="rounded-3xl border border-border bg-background/95 p-3 shadow-xl shadow-black/10">
                  <MobileServices current={service} onNavigate={closeAll} />

                  <div className="my-2 border-t border-border" />

                  <Link
                    href={surfaceUrl("main", "/partners")}
                    onClick={closeAll}
                    prefetch={false}
                    aria-current={pathname === "/partners" ? "page" : undefined}
                    className={drawerRowClass}
                  >
                    Partners
                  </Link>
                  <Link
                    href={surfaceUrl("main", "/contact")}
                    onClick={closeAll}
                    prefetch={false}
                    aria-current={pathname === "/contact" ? "page" : undefined}
                    className={drawerRowClass}
                  >
                    Contact
                  </Link>

                  {/* Account */}
                  {!authReady ? (
                    <div aria-hidden className="mt-1 h-12 rounded-2xl bg-muted/50" />
                  ) : isLoggedIn ? (
                    <div className="mt-1">
                      <p className="px-4 pb-1 pt-2 text-sm text-muted-foreground">
                        Signed in as <span className="font-semibold text-foreground">{accountName}</span>
                      </p>
                      <Link
                        href={surfaceUrl("main", "/dashboard")}
                        prefetch={false}
                        onClick={closeAll}
                        className={drawerRowClass}
                      >
                        <LayoutDashboard aria-hidden className="h-5 w-5 text-accent" />
                        My dashboard
                      </Link>
                      {isAdmin && (
                        <Link
                          href={surfaceUrl("admin")}
                          prefetch={false}
                          onClick={closeAll}
                          className={drawerRowClass}
                        >
                          <ShieldCheck aria-hidden className="h-5 w-5 text-accent" />
                          Admin
                        </Link>
                      )}
                      {isFacilitator && (
                        <Link
                          href={surfaceUrl("facilitator")}
                          prefetch={false}
                          onClick={closeAll}
                          className={drawerRowClass}
                        >
                          <Briefcase aria-hidden className="h-5 w-5 text-accent" />
                          Facilitator
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className={cn(drawerRowClass, "w-full text-left")}
                      >
                        <LogOut aria-hidden className="h-5 w-5 text-accent" />
                        Log out
                      </button>
                    </div>
                  ) : (
                    <Link
                      href={surfaceUrl("main", "/auth/login")}
                      prefetch={false}
                      onClick={closeAll}
                      className={cn(drawerRowClass, "mt-1")}
                    >
                      Sign in
                    </Link>
                  )}

                  {/* Reach us */}
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
                    <Button
                      asChild
                      variant="outline"
                      className="h-11 rounded-full border-border bg-background font-semibold"
                    >
                      <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
                        <MessageCircle aria-hidden className="h-4 w-4" />
                        WhatsApp
                      </a>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="h-11 rounded-full border-border bg-background font-semibold"
                    >
                      <a href={`tel:${CONTACT.phone}`}>
                        <Phone aria-hidden className="h-4 w-4" />
                        Call us
                      </a>
                    </Button>
                  </div>

                  {action && (
                    <div className="mt-3">
                      <ActionButton action={action} size="drawer" onNavigate={closeAll} />
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
}
