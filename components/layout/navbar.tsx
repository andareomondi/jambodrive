"use client";

import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useState, useEffect, useMemo, useCallback } from "react";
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
    const handleScroll = () => {
      setScrolled(window.scrollY > 4);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogout = useCallback(async () => {
    const supabase = createClient();
    try {
      await supabase.auth.signOut();
      setIsOpen(false);
      toast.success("Logged out successfully!");
    } catch {
      toast.error("Error logging out. Please try again.");
    }
  }, []);

  const closeAll = useCallback(() => {
    setIsOpen(false);
    setIsBookModalOpen(false);
  }, []);

  const isLoggedIn = useMemo(() => !!user, [user]);
  const isTransparentRoute = TRANSPARENT_ROUTES.has(pathname);
  const transparentOverlay = isTransparentRoute && !scrolled;

  const desktopNavLinkClass = cn(
    "font-display rounded-full px-3.5 py-2 text-lg font-semibold tracking-wide text-foreground/85 transition-colors duration-200 hover:bg-white/8 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    transparentOverlay && "text-white/90 hover:bg-white/10 hover:text-white",
  );

  const handleServiceClick = useCallback(
    (
      e: React.MouseEvent<HTMLAnchorElement>,
      service: (typeof BOOKING_SERVICES)[number],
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
      className={cn(
        "left-0 right-0 z-50 border-b backdrop-blur-xl transition-all duration-300",
        isTransparentRoute
          ? scrolled
            ? "fixed top-0 border-border/80 bg-background/90 shadow-lg shadow-black/10"
            : "absolute top-0 border-transparent bg-transparent shadow-none backdrop-blur-none"
          : cn(
              "sticky top-0",
              scrolled
                ? "border-border/80 bg-background/90 shadow-lg shadow-black/10"
                : "border-border/70 bg-background/85 shadow-sm shadow-black/5",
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
              src="/logo.ico"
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
              className={`relative ${desktopNavLinkClass}`}
            >
              Home
              {pathname === "/" && <motion.span layoutId="nav-active" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent" />}
            </Link>
            <Link
              href="https://cosmara.co.ke/cars"
              className={`relative ${desktopNavLinkClass}`}
              prefetch={true}
            >
              Browse All
              {pathname.startsWith("/cars") && <motion.span layoutId="nav-active" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent" />}
            </Link>
            {role === "super_admin" && (
              <Link
                href={surfacePath("admin")}
                prefetch={false}
                className={desktopNavLinkClass}
              >
                Admin
              </Link>
            )}
            {role === "facilitator" && (
              <Link
                href={surfacePath("facilitator")}
                prefetch={false}
                className={desktopNavLinkClass}
              >
                Facilitator
              </Link>
            )}
            <Link href={surfacePath("gallery")} className={`relative ${desktopNavLinkClass}`}>
              Gallery
              {pathname.startsWith("/gallery") && <motion.span layoutId="nav-active" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent" />}
            </Link>
            <Link
              href={surfacePath("airport")}
              prefetch={true}
              className={`relative ${desktopNavLinkClass}`}
            >
              Airport Pickups
              {pathname.startsWith("/airport-pickup") && <motion.span layoutId="nav-active" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent" />}
            </Link>
            <Link
              href={surfacePath("weddings")}
              prefetch={true}
              className={`relative ${desktopNavLinkClass}`}
            >
              Wedding Events
              {pathname.startsWith("/wedding-events") && <motion.span layoutId="nav-active" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent" />}
            </Link>
            <Link href={surfacePath("tours")} className={`relative ${desktopNavLinkClass}`}>
              Tours
              {pathname.startsWith("/tours") && <motion.span layoutId="nav-active" className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-accent" />}
            </Link>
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
                    "rounded-full px-4 font-semibold text-foreground/80 hover:bg-white/8 hover:text-foreground",
                    transparentOverlay &&
                      "text-white/90 hover:bg-white/10 hover:text-white",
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
                    "rounded-full px-4 font-semibold text-foreground/80 hover:bg-white/8 hover:text-foreground",
                    transparentOverlay &&
                      "text-white/90 hover:bg-white/10 hover:text-white",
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
                  "rounded-full px-4 font-semibold text-foreground/80 hover:bg-white/8 hover:text-foreground",
                  transparentOverlay &&
                    "text-white/90 hover:bg-white/10 hover:text-white",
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
            onClick={() => setIsOpen((v) => !v)}
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-full border shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:hidden",
              transparentOverlay
                ? "border-white/25 bg-black/30 text-white backdrop-blur-md hover:border-white/40 hover:bg-black/45"
                : "border-border/80 bg-background/55 text-foreground backdrop-blur-lg hover:border-accent/50 hover:bg-accent/10 hover:text-accent",
            )}
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden lg:hidden"
          >
          <div className="border-t border-border/70 pb-5 pt-4">
            <div className="rounded-3xl border border-border/80 bg-background/95 p-3 shadow-2xl shadow-black/15 backdrop-blur-xl">
              <div className="flex flex-col gap-1">
                <Link
                  href="/"
                  onClick={closeAll}
                  prefetch={true}
                  className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Home
                </Link>

                <div className="mt-2 flex flex-col gap-1 border-t border-border/70 pt-3">
                  <Link
                    href="https://cosmara.co.ke/cars"
                    onClick={closeAll}
                    className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Browse All Cars
                  </Link>

                  {role === "super_admin" && (
                    <Link
                      href={surfacePath("admin")}
                      prefetch={false}
                      onClick={closeAll}
                      className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Admin
                    </Link>
                  )}

                  {role === "facilitator" && (
                    <Link
                      href={surfacePath("facilitator")}
                      prefetch={false}
                      onClick={closeAll}
                      className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Facilitator
                    </Link>
                  )}
                  <Link
                    href={surfacePath("gallery")}
                    onClick={closeAll}
                    className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Gallery
                  </Link>
                  <Link
                    href={surfacePath("airport")}
                    onClick={closeAll}
                    prefetch={true}
                    className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Airport Pickups
                  </Link>
                  <Link
                    href={surfacePath("weddings")}
                    onClick={closeAll}
                    prefetch={true}
                    className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Wedding Events
                  </Link>
                  <Link
                    href={surfacePath("tours")}
                    onClick={closeAll}
                    className="font-display rounded-2xl px-4 py-3 text-lg font-semibold tracking-wide text-foreground transition-colors hover:bg-accent/10 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Tours
                  </Link>
                </div>
              </div>

              {/* Mobile auth & CTA */}
              <div className="mt-3 flex flex-col gap-2 border-t border-border/70 px-1 pt-4">
                {!authReady ? (
                  <div aria-hidden className="h-9 w-40" />
                ) : isLoggedIn ? (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      asChild
                      className="h-11 flex-1 rounded-full font-bold"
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
                      className="h-11 flex-1 rounded-full font-bold"
                      onClick={handleLogout}
                    >
                      Log Out
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    asChild
                    className="h-11 w-full rounded-full font-bold"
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
                  className="mt-1 h-12 w-full rounded-full bg-accent font-extrabold text-accent-foreground shadow-lg shadow-accent/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent/90"
                >
                  Book Now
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
