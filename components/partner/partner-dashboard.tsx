"use client";

import Link from "next/link";
import { CalendarDays, Car, CircleDollarSign, Clock, FileCheck2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PartnerApplication, PartnerBooking, PartnerOwnedCar } from "@/lib/partner/types";

const KES = (amount: number) => `KSh ${Math.round(amount).toLocaleString("en-KE")}`;

const BOOKING_STYLES: Record<string, string> = {
  confirmed: "bg-primary/10 text-primary",
  completed: "bg-emerald-500/10 text-emerald-700",
  pending: "bg-amber-500/10 text-amber-800",
  cancelled: "bg-muted text-muted-foreground",
  failed: "bg-destructive/10 text-destructive",
};

function daysOf(booking: PartnerBooking) {
  return booking.days && booking.days > 0 ? booking.days : 1;
}

/** What the partner earns from a booking: their payout per day, times the days hired. */
function payoutOf(booking: PartnerBooking) {
  return (booking.cars?.partner_payout_per_day ?? 0) * daysOf(booking);
}

export function PartnerDashboard({
  application,
  cars,
  bookings,
}: {
  application: PartnerApplication | null;
  cars: PartnerOwnedCar[];
  bookings: PartnerBooking[];
}) {
  const live = bookings.filter((booking) => booking.status !== "cancelled" && booking.status !== "failed");
  const earned = bookings
    .filter((booking) => booking.status === "confirmed" || booking.status === "completed")
    .reduce((sum, booking) => sum + payoutOf(booking), 0);
  const expected = bookings
    .filter((booking) => booking.status === "pending")
    .reduce((sum, booking) => sum + payoutOf(booking), 0);
  const available = cars.filter((car) => car.available).length;

  const perCar = cars.map((car) => {
    const carBookings = live.filter((booking) => booking.car_id === car.id);
    const carEarned = bookings
      .filter((booking) => booking.car_id === car.id && (booking.status === "confirmed" || booking.status === "completed"))
      .reduce((sum, booking) => sum + payoutOf(booking), 0);
    return { car, bookings: carBookings.length, earned: carEarned };
  });
  const maxEarned = Math.max(1, ...perCar.map((row) => row.earned));

  const hasNothing = !application && cars.length === 0;

  return (
    <div className="space-y-8">
      <Card className="p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Partner status</p>
          <h2 className="text-xl font-semibold">
            {application?.status === "submitted"
              ? "Your request is under review"
              : application?.status === "draft"
                ? "Your application is in progress"
                : cars.length > 0
                  ? "You are a Cosmara car partner"
                  : "Offer your car to Cosmara"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {hasNothing
              ? "Share your car(s) with our hire fleet and earn a payout for every day they are rented."
              : application?.status === "submitted"
                ? "Nothing is listed for hire until our team approves your cars."
                : application?.status === "draft"
                  ? "Your progress is saved. Pick up where you left off."
                  : "Track your cars and their bookings below."}
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/partner/apply">
            {hasNothing ? "Start application" : application?.status === "draft" ? "Continue application" : "Add or review application"}
          </Link>
        </Button>
      </Card>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Car className="h-4 w-4" />} label="Cars listed" value={String(cars.length)} hint={`${available} available now`} />
        <Stat icon={<CalendarDays className="h-4 w-4" />} label="Bookings" value={String(live.length)} hint="Excluding cancelled" />
        <Stat icon={<CircleDollarSign className="h-4 w-4" />} label="Earned" value={KES(earned)} hint="Confirmed and completed" />
        <Stat icon={<Clock className="h-4 w-4" />} label="Expected" value={KES(expected)} hint="Pending payment" />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Your cars</h3>
        {cars.length === 0 ? (
          <p className="text-sm text-muted-foreground">Your cars appear here once our team approves your application.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {perCar.map(({ car, bookings: count, earned: carEarned }) => (
              <Card key={car.id} className="p-4 space-y-3">
                <div className="flex gap-4">
                  {car.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={car.image} alt={car.name} className="h-20 w-28 rounded-md object-cover" />
                  ) : null}
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {car.name} {car.model}
                    </p>
                    <p className="text-sm text-muted-foreground">{car.year}</p>
                    <p className="text-sm">
                      Your payout {KES(car.partner_payout_per_day ?? 0)} / day · listed at {KES(car.price)} / day
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span>{count} booking(s)</span>
                  <span className="font-medium">{KES(carEarned)} earned</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden" aria-hidden>
                  <div className="h-full bg-primary" style={{ width: `${(carEarned / maxEarned) * 100}%` }} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Bookings on your cars</h3>
        {bookings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No bookings yet. They appear here as soon as a customer books one of your cars.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="p-3">Car</th>
                  <th className="p-3">Pickup</th>
                  <th className="p-3">Return</th>
                  <th className="p-3">Days</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Your payout</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id} className="border-t">
                    <td className="p-3">{booking.cars ? `${booking.cars.name} ${booking.cars.model}` : "Car"}</td>
                    <td className="p-3">{booking.pickup_date}</td>
                    <td className="p-3">{booking.return_date}</td>
                    <td className="p-3">{daysOf(booking)}</td>
                    <td className="p-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${BOOKING_STYLES[booking.status ?? "pending"] ?? ""}`}>
                        {booking.status ?? "pending"}
                      </span>
                    </td>
                    <td className="p-3 text-right">{KES(payoutOf(booking))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <FileCheck2 className="h-3.5 w-3.5" /> Payout figures are estimates from your daily payout and the days booked.
      </p>
    </div>
  );
}

function Stat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint: string }) {
  return (
    <Card className="p-4 space-y-1">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}
