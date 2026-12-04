"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Clock3, CreditCard, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function BusinessContextBar() {
  const [message, setMessage] = useState<string | null>(null);
  const [href, setHref] = useState("/dashboard");
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const load = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) return;

      const [booking, airport, wedding] = await Promise.all([
        supabase.from("bookings").select("id,status").eq("profile_id", user.id).in("status", ["pending", "failed"]).limit(1).maybeSingle(),
        supabase.from("airport_pickups").select("id,status").eq("customer_id", user.id).in("status", ["pending_payment", "payment_failed"]).limit(1).maybeSingle(),
        supabase.from("wedding_event_requests").select("id,status,payment_status").eq("customer_id", user.id).eq("payment_status", "pending").limit(1).maybeSingle(),
      ]);

      if (!active) return;
      if (booking.data) {
        setMessage(booking.data.status === "failed" ? "A car hire payment needs attention" : "A car hire payment is pending");
      } else if (airport.data) {
        setMessage("An airport pickup payment needs attention");
      } else if (wedding.data) {
        setMessage("A wedding transport payment is pending");
      } else {
        setMessage(null);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    setHref(message.includes("airport") ? "/airport-pickup" : message.includes("wedding") ? "/wedding-events" : "/dashboard");
  }, [message]);

  return (
    <AnimatePresence>
      {message && !dismissed && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.24 }}
          className="fixed left-1/2 top-[4.75rem] z-[45] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2"
        >
          <Link
            href={href}
            className="flex items-center gap-3 rounded-full border border-border bg-card/95 px-3 py-2 shadow-lg backdrop-blur-xl transition-colors hover:border-accent/50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
              {message.includes("pending") ? <Clock3 className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{message}</span>
            <span className="hidden text-xs font-medium text-accent sm:inline">View</span>
            <button
              type="button"
              aria-label="Dismiss reminder"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDismissed(true);
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
