"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Clock3, X, type LucideIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { surfaceUrl } from "@/lib/routing/surfaces";

interface Reminder {
  /** A dismissed reminder stays hidden until a different one appears. */
  key: string;
  Icon: LucideIcon;
  iconClass: string;
  title: string;
  href: string;
}

const ATTENTION = { Icon: AlertCircle, iconClass: "bg-destructive/10 text-destructive" };
const PENDING = { Icon: Clock3, iconClass: "bg-accent/10 text-accent" };

/** The first unpaid or failed payment, in priority order: car hire, airport, wedding. */
function pickReminder(
  booking: { status?: string | null } | null,
  airport: { status?: string | null } | null,
  wedding: { status?: string | null } | null,
): Reminder | null {
  if (booking) {
    return booking.status === "failed"
      ? { key: "booking-failed", ...ATTENTION, title: "A car hire payment needs attention", href: "/dashboard" }
      : { key: "booking-pending", ...PENDING, title: "A car hire payment is pending", href: "/dashboard" };
  }
  if (airport) {
    return {
      key: "airport-attention",
      ...ATTENTION,
      title: "An airport pickup payment needs attention",
      href: surfaceUrl("airport"),
    };
  }
  if (wedding) {
    return { key: "wedding-pending", ...PENDING, title: "A wedding transport payment is pending", href: surfaceUrl("weddings") };
  }
  return null;
}

export function BusinessContextBar() {
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const load = async (userId: string | null) => {
      if (!userId) {
        if (active) setReminder(null);
        return;
      }

      const [booking, airport, wedding] = await Promise.all([
        supabase
          .from("bookings")
          .select("id,status")
          .eq("profile_id", userId)
          .in("status", ["pending", "failed"])
          .limit(1)
          .maybeSingle(),
        supabase
          .from("airport_pickups")
          .select("id,status")
          .eq("customer_id", userId)
          .in("status", ["pending_payment", "payment_failed"])
          .limit(1)
          .maybeSingle(),
        supabase
          .from("wedding_event_requests")
          .select("id,status,payment_status")
          .eq("customer_id", userId)
          .eq("payment_status", "pending")
          .limit(1)
          .maybeSingle(),
      ]);

      if (!active) return;
      setReminder(pickReminder(booking.data, airport.data, wedding.data));
    };

    // The bar lives in the layout, so reload it on sign-in and sign-out.
    void supabase.auth.getSession().then(({ data }) => load(data.session?.user.id ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void load(session?.user.id ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const visible = reminder && reminder.key !== dismissedKey ? reminder : null;

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.section
          key={visible.key}
          aria-label="Payment reminder"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="overflow-hidden"
        >
          <div className="border-b border-border bg-card/95 backdrop-blur-xl">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
              <div className="flex min-w-0 flex-1 basis-[13rem] items-center gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${visible.iconClass}`}>
                  <visible.Icon className="h-4 w-4" aria-hidden />
                </span>
                <p className="min-w-0 text-sm font-semibold leading-snug text-foreground">{visible.title}</p>
              </div>

              <div className="ml-auto flex shrink-0 items-center gap-1">
                <Link
                  href={visible.href}
                  className="inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  View
                </Link>
                <button
                  type="button"
                  aria-label="Dismiss reminder"
                  onClick={() => setDismissedKey(visible.key)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
