"use client";

import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import {
  Menu,
  X,
  ArrowUpRight,
  CarFront,
  UserCheck,
  Map as MapIcon,
  Plane,
  Building,
  PartyPopper,
  ChevronDown,
  ShieldCheck,
  Briefcase,
  Sparkles,
  Compass,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { User } from "@supabase/supabase-js";
import { surfacePath } from "@/lib/routing/surfaces";

const BOOKING_SERVICES = [
  {
    href: "https://cosmara.co.ke/cars?service=self-chauffeured",
    title: "Self-Chauffeured",
    desc: "Drive yourself at your own pace",
    icon: CarFront,
    comingSoon: false,
  },
  {
    href: "https://cosmara.co.ke/cars?service=chauffeured",
    title: "Chauffeured",
    desc: "Sit back and let our experts drive",
    icon: UserCheck,
    comingSoon: false,
  },
  {
    href: surfacePath("airport"),
    title: "Airport Pickups",
    desc: "Seamless airport transfers",
    icon: Plane,
    comingSoon: false,
  },
  {
    href: surfacePath("weddings"),
    title: "Wedding Events",
    desc: "Make your special day perfect",
    icon: PartyPopper,
    comingSoon: false,
  },
  {
    href: surfacePath("tours"),
    title: "Tours",
    desc: "Explore amazing destinations",
    icon: MapIcon,
    comingSoon: false,
  },
  {
    href: "#",
    title: "Hotel Bookings",
    desc: "Comfortable stays guaranteed",
    icon: Building,
    comingSoon: true,
  },
] as const;

const OUR_SERVICES_LINKS = [
  {
    href: "https://cosmara.co.ke/cars",
    title: "Car Hire",
    desc: "Self-drive & chauffeured fleet",
    icon: CarFront,
    comingSoon: false,
  },
  {
    href: surfacePath("tours"),
    title: "Tours",
    desc: "Curated trips & destinations",
    icon: MapIcon,
    comingSoon: false,
  },
  {
    href: surfacePath("airport"),
    title: "Airport Pickups",
    desc: "Punctual terminal transfers",
    icon: Plane,
    comingSoon: false,
  },
  {
    href: surfacePath("weddings"),
    title: "Wedding Events",
    desc: "Bridal & convoy fleet packages",
    icon: PartyPopper,
    comingSoon: false,
  },
] as const;

// Toggle or customize car categories as needed
const CAR_CATEGORIES = [
  {
    label: "SUVs & Crossovers",
    href: "https://cosmara.co.ke/cars?category=suv",
  },
  {
    label: "Luxury & Executive",
    href: "https://cosmara.co.ke/cars?category=luxury",
  },
  { label: "4x4 & Safari", href: "https://cosmara.co.ke/cars?category=4x4" },
  { label: "Sedans & City", href: "https://cosmara.co.ke/cars?category=sedan" },
] as const;

const SHOW_CATEGORIES_IN_MENU = true;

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

export function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Desktop dropdown states
  const [servicesOpen, setServicesOpen] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);

  // Mobile accordion states
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [mobileStaffOpen, setMobileStaffOpen] = useState(false);

  const navRef = useRef<HTMLElement | null>(null);
  const menuOpenScrollYRef = useRef<number>(0);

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

  // Record scroll position when mobile menu opens
  useEffect(() => {
    if (isOpen) {
      menuOpenScrollYRef.current = window.scrollY;
    }
  }, [isOpen]);

  // Update navbar scrolled state & auto-close mobile menu when scrolling
  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      setScrolled(currentY > 4);

      if (isOpen && Math.abs(currentY - menuOpenScrollYRef.current) > 24) {
        setIsOpen(false);
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isOpen]);

  // Close desktop dropdowns on outside click or Escape
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setServicesOpen(false);
        setStaffOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setServicesOpen(false);
        setStaffOpen(false);
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const closeAll = useCallback(() => {
    setIsOpen(false);
    setIsBookModalOpen(false);
    setServicesOpen(false);
    setStaffOpen(false);
  }, []);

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

  const isLoggedIn = useMemo(() => !!user, [user]);
  const isAdmin = role === "super_admin" || role === "admin";
  const isFacilitator = role === "facilitator" || isAdmin;
  const hasStaffAccess = isAdmin || isFacilitator;

  const isTransparentRoute = TRANSPARENT_ROUTES.has(pathname);
  const transparentOverlay = isTransparentRoute && !scrolled && !isOpen;

  const desktopNavLinkClass = cn(
    "font-display inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-base font-semibold tracking-wide text-foreground/85 transition-colors duration-200 hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    transparentOverlay && "text-white/90 hover:bg-white/12 hover:text-white",
  );

  const handleServiceClick = useCallback(
    (
      e: React.MouseEvent<HTMLAnchorElement>,
      service: { title: string; comingSoon?: boolean },
    ) => {
      if (service.comingSoon) {
        e.preventDefault();
        toast.info(
          `${service.title} are still under development and coming soon!`,
        );
      } else {
        closeAll();
      }
    },
    [closeAll],
  );

  return (
    <nav
      ref={navRef}
      className={cn(
        "left-0 right-0 z-50 border-b backdrop-blur-xl transition-all duration-300",
        isTransparentRoute
          ? scrolled || isOpen
            ? "fixed top-0 border-border/80 bg-background/85 shadow-lg shadow-black/10"
            : "absolute top-0 border-transparent bg-transparent shadow-none backdrop-blur-none"
          : cn(
              "sticky top-0",
              scrolled
                ? "border-border/80 bg-background/85 shadow-lg shadow-black/10"
                : "border-border/70 bg-background/80 shadow-sm shadow-black/5",
            ),
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-[4.5rem] items-center justify-between gap-4">
          {/* Logo */}
          <Link
            href="https://cosmara.co.ke"
            onClick={closeAll}
            className="group flex shrink-0 items-center gap-3 rounded-full pr-3 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <AppImage
              src="/favicon.ico"
              alt="Cosmara Logo"
              width={38}
              height={38}
              className="rounded-full border border-transparent ring-1 ring-white/15"
              priority
            />
            <span
              className={cn(
                "font-display text-2xl font-semibold tracking-wide text-foreground sm:text-[1.75rem]",
                transparentOverlay && "text-white",
              )}
            >
              Cosmara
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden items-center gap-1 lg:flex">
            <Link
              href="https://cosmara.co.ke"
              prefetch={true}
              onClick={closeAll}
              className={`relative ${desktopNavLinkClass}`}
            >
              Home
              {pathname === "/" && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent"
                />
              )}
            </Link>

            <Link
              href="https://cosmara.co.ke/cars"
              onClick={closeAll}
              className={`relative ${desktopNavLinkClass}`}
              prefetch={true}
            >
              Browse Cars
              {pathname.startsWith("/cars") && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent"
                />
              )}
            </Link>

            {/* Our Services Grouped Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setServicesOpen(true)}
              onMouseLeave={() => setServicesOpen(false)}
            >
              <button
                type="button"
                onClick={() => {
                  setServicesOpen((prev) => !prev);
                  setStaffOpen(false);
                }}
                aria-expanded={servicesOpen}
                className={cn(
                  desktopNavLinkClass,
                  (pathname.startsWith("/airport-pickup") ||
                    pathname.startsWith("/wedding-events") ||
                    pathname.startsWith("/tours")) &&
                    "text-accent",
                )}
              >
                <span>Our Services</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-200",
                    servicesOpen && "rotate-180",
                  )}
                />
              </button>

              <AnimatePresence>
                {servicesOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute left-0 top-full z-50 mt-2 w-[22rem] rounded-2xl border border-white/15 bg-background/90 p-2.5 shadow-2xl shadow-black/25 backdrop-blur-2xl"
                  >
                    <div className="grid grid-cols-1 gap-1">
                      {OUR_SERVICES_LINKS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.title}
                            href={item.href}
                            prefetch={true}
                            onClick={(e) => handleServiceClick(e, item)}
                            className="group flex items-start gap-3 rounded-xl p-2.5 transition-colors hover:bg-accent/10"
                          >
                            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-foreground group-hover:text-accent">
                                {item.title}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {item.desc}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    {SHOW_CATEGORIES_IN_MENU && (
                      <div className="mt-2 border-t border-border/60 pt-2.5">
                        <div className="mb-1.5 flex items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          <Compass className="h-3.5 w-3.5 text-accent" />
                          <span>Car Categories</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                          {CAR_CATEGORIES.map((cat) => (
                            <Link
                              key={cat.label}
                              href={cat.href}
                              onClick={closeAll}
                              className="rounded-full border border-border/70 bg-background/60 px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:border-accent/50 hover:bg-accent/10 hover:text-accent"
                            >
                              {cat.label}
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Gallery (kept visible at top level) */}
            <Link
              href={surfacePath("gallery")}
              onClick={closeAll}
              className={`relative ${desktopNavLinkClass}`}
            >
              Gallery
              {pathname.startsWith("/gallery") && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent"
                />
              )}
            </Link>

            {/* Grouped Admin & Facilitator Menu (Admin sees both) */}
            {hasStaffAccess && (
              <div
                className="relative"
                onMouseEnter={() => setStaffOpen(true)}
                onMouseLeave={() => setStaffOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setStaffOpen((prev) => !prev);
                    setServicesOpen(false);
                  }}
                  aria-expanded={staffOpen}
                  className={desktopNavLinkClass}
                >
                  <span>Workspace</span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 transition-transform duration-200",
                      staffOpen && "rotate-180",
                    )}
                  />
                </button>

                <AnimatePresence>
                  {staffOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl border border-white/15 bg-background/90 p-2 shadow-2xl shadow-black/25 backdrop-blur-2xl"
                    >
                      {isAdmin && (
                        <Link
                          href={surfacePath("admin")}
                          prefetch={false}
                          onClick={closeAll}
                          className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-accent/10"
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent group-hover:bg-accent group-hover:text-accent-foreground">
                            <ShieldCheck className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-foreground group-hover:text-accent">
                              Admin
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              Superuser controls
                            </div>
                          </div>
                        </Link>
                      )}

                      {isFacilitator && (
                        <Link
                          href={surfacePath("facilitator")}
                          prefetch={false}
                          onClick={closeAll}
                          className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-accent/10"
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent group-hover:bg-accent group-hover:text-accent-foreground">
                            <Briefcase className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-foreground group-hover:text-accent">
                              Facilitator
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              Operations & bookings
                            </div>
                          </div>
                        </Link>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Desktop auth & CTA */}
          <div className="hidden items-center justify-end gap-2 lg:flex">
            {!authReady ? (
              <div aria-hidden className="h-9 w-40" />
            ) : isLoggedIn ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  className={cn(
                    "rounded-full px-4 font-semibold text-foreground/80 hover:bg-white/10 hover:text-foreground",
                    transparentOverlay &&
                      "text-white/90 hover:bg-white/12 hover:text-white",
                  )}
                >
                  <Link href="https://cosmara.co.ke/dashboard" prefetch={false}>
                    Profile
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleLogout}
                  className={cn(
                    "rounded-full px-4 font-semibold text-foreground/80 hover:bg-white/10 hover:text-foreground",
                    transparentOverlay &&
                      "text-white/90 hover:bg-white/12 hover:text-white",
                  )}
                >
                  Log Out
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                asChild
                className={cn(
                  "rounded-full px-4 font-semibold text-foreground/80 hover:bg-white/10 hover:text-foreground",
                  transparentOverlay &&
                    "text-white/90 hover:bg-white/12 hover:text-white",
                )}
              >
                <Link href="https://cosmara.co.ke/auth/login" prefetch={false}>
                  Sign In
                </Link>
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => setIsBookModalOpen(true)}
              className="ml-1 h-10 rounded-full bg-accent px-5 font-bold text-accent-foreground shadow-lg shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-accent/30"
            >
              Book Now
              <ArrowUpRight className="ml-0.5 h-4 w-4" />
            </Button>
          </div>

          {/* Mobile toggle */}
          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-full border shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:hidden",
              transparentOverlay
                ? "border-white/25 bg-black/35 text-white backdrop-blur-xl hover:border-white/45 hover:bg-black/50"
                : "border-white/15 bg-background/65 text-foreground backdrop-blur-xl hover:border-accent/50 hover:bg-accent/10 hover:text-accent",
            )}
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Frosted-Glass Mobile Menu */}
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="mobile-menu"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden lg:hidden"
            >
              <div className="pb-5 pt-2">
                <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-background/75 p-3.5 shadow-2xl shadow-black/30 ring-1 ring-inset ring-white/10 backdrop-blur-2xl">
                  {/* Subtle ambient frosted glow */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-accent/15 blur-2xl"
                  />

                  <div className="relative flex flex-col gap-1">
                    <Link
                      href="https://cosmara.co.ke"
                      onClick={closeAll}
                      prefetch={true}
                      className="font-display flex items-center justify-between rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-white/10 hover:text-accent"
                    >
                      <span>Home</span>
                    </Link>

                    <Link
                      href="https://cosmara.co.ke/cars"
                      onClick={closeAll}
                      prefetch={true}
                      className="font-display flex items-center justify-between rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-white/10 hover:text-accent"
                    >
                      <span>Browse Cars</span>
                    </Link>

                    <Link
                      href={surfacePath("gallery")}
                      onClick={closeAll}
                      className="font-display flex items-center justify-between rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-white/10 hover:text-accent"
                    >
                      <span>Gallery</span>
                    </Link>

                    {/* Our Services Accordion Group */}
                    <div className="mt-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5 backdrop-blur-md">
                      <button
                        type="button"
                        onClick={() => setMobileServicesOpen((v) => !v)}
                        aria-expanded={mobileServicesOpen}
                        className="font-display flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-base font-semibold tracking-wide text-foreground transition-colors hover:bg-white/5"
                      >
                        <span className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-accent" />
                          <span>Our Services</span>
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 text-muted-foreground transition-transform duration-200",
                            mobileServicesOpen && "rotate-180",
                          )}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {mobileServicesOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-1 flex flex-col gap-0.5 px-1 pb-1">
                              {OUR_SERVICES_LINKS.map((item) => {
                                const Icon = item.icon;
                                return (
                                  <Link
                                    key={item.title}
                                    href={item.href}
                                    onClick={(e) => handleServiceClick(e, item)}
                                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground/90 transition-colors hover:bg-accent/15 hover:text-accent"
                                  >
                                    <Icon className="h-4 w-4 text-accent" />
                                    <span>{item.title}</span>
                                  </Link>
                                );
                              })}

                              {SHOW_CATEGORIES_IN_MENU && (
                                <div className="mt-2 border-t border-white/10 pt-2">
                                  <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Categories
                                  </div>
                                  <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                                    {CAR_CATEGORIES.map((cat) => (
                                      <Link
                                        key={cat.label}
                                        href={cat.href}
                                        onClick={closeAll}
                                        className="rounded-full border border-white/10 bg-background/50 px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:border-accent/50 hover:text-accent"
                                      >
                                        {cat.label}
                                      </Link>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Grouped Admin & Facilitator Section (Admin sees both) */}
                    {hasStaffAccess && (
                      <div className="mt-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5 backdrop-blur-md">
                        <button
                          type="button"
                          onClick={() => setMobileStaffOpen((v) => !v)}
                          aria-expanded={mobileStaffOpen}
                          className="font-display flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-base font-semibold tracking-wide text-foreground transition-colors hover:bg-white/5"
                        >
                          <span>Workspace</span>
                          <ChevronDown
                            className={cn(
                              "h-4 w-4 text-muted-foreground transition-transform duration-200",
                              mobileStaffOpen && "rotate-180",
                            )}
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {mobileStaffOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-1 flex flex-col gap-0.5 px-1 pb-1">
                                {isAdmin && (
                                  <Link
                                    href={surfacePath("admin")}
                                    prefetch={false}
                                    onClick={closeAll}
                                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground/90 transition-colors hover:bg-accent/15 hover:text-accent"
                                  >
                                    <ShieldCheck className="h-4 w-4 text-accent" />
                                    <span>Admin</span>
                                  </Link>
                                )}
                                {isFacilitator && (
                                  <Link
                                    href={surfacePath("facilitator")}
                                    prefetch={false}
                                    onClick={closeAll}
                                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground/90 transition-colors hover:bg-accent/15 hover:text-accent"
                                  >
                                    <Briefcase className="h-4 w-4 text-accent" />
                                    <span>Facilitator</span>
                                  </Link>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>

                  {/* Mobile auth & CTA */}
                  <div className="relative mt-3.5 flex flex-col gap-2 border-t border-white/10 pt-3.5">
                    {!authReady ? (
                      <div
                        aria-hidden
                        className="h-11 w-full rounded-full bg-white/5"
                      />
                    ) : isLoggedIn ? (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          asChild
                          className="h-11 flex-1 rounded-full border-white/15 bg-background/50 font-bold backdrop-blur-md hover:bg-white/10"
                        >
                          <Link
                            href="https://cosmara.co.ke/dashboard"
                            prefetch={false}
                            onClick={closeAll}
                          >
                            Profile
                          </Link>
                        </Button>
                        <Button
                          variant="outline"
                          className="h-11 flex-1 rounded-full border-white/15 bg-background/50 font-bold backdrop-blur-md hover:bg-white/10"
                          onClick={handleLogout}
                        >
                          Log Out
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        asChild
                        className="h-11 w-full rounded-full border-white/15 bg-background/50 font-bold backdrop-blur-md hover:bg-white/10"
                      >
                        <Link
                          href="https://cosmara.co.ke/auth/login"
                          prefetch={false}
                          onClick={closeAll}
                        >
                          Sign In
                        </Link>
                      </Button>
                    )}

                    <Button
                      onClick={() => {
                        setIsOpen(false);
                        setIsBookModalOpen(true);
                      }}
                      className="mt-0.5 h-12 w-full rounded-full bg-accent font-extrabold text-accent-foreground shadow-lg shadow-accent/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90"
                    >
                      Book Now
                      <ArrowUpRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Book Now Modal */}
      <Dialog.Root open={isBookModalOpen} onOpenChange={setIsBookModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />

          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-50 w-full max-w-4xl -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl md:p-8 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]"
            aria-describedby="booking-modal-description"
          >
            <Dialog.Close className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </Dialog.Close>

            <div className="mb-8 text-center md:text-left">
              <Dialog.Title className="text-2xl font-bold text-foreground md:text-3xl">
                What are you looking for?
              </Dialog.Title>
              <Dialog.Description
                id="booking-modal-description"
                className="mt-2 text-sm text-muted-foreground md:text-base"
              >
                Select a service below to proceed with your booking.
              </Dialog.Description>
            </div>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
              {BOOKING_SERVICES.map((item) => {
                const IconComponent = item.icon;
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    prefetch={item.comingSoon ? false : undefined}
                    onClick={(e) => handleServiceClick(e, item)}
                    className="group relative flex flex-col items-center overflow-hidden rounded-xl border border-border bg-card p-5 text-center transition-all hover:border-accent hover:bg-accent/5"
                  >
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 transition-all group-hover:scale-110 group-hover:bg-accent/20">
                      <IconComponent className="h-7 w-7 text-accent" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground md:text-base">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 hidden text-xs text-muted-foreground md:block">
                      {item.desc}
                    </p>

                    {item.comingSoon && (
                      <div className="absolute right-2 top-2 rounded-sm bg-muted/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Soon
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </nav>
  );
}
