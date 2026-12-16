import type { Metadata } from "next";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { AirportPickupClient } from "@/components/booking/airport-pickup-client";
import { AirportLanding } from "@/components/services/landings";
import { getActiveAirportPickupRates } from "@/lib/services/airport-pickups";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "JKIA Airport Pickup & Transfers in Nairobi",
  description:
    "Book a Nairobi airport pickup from JKIA or another configured airport. Choose your destination, confirm the fare upfront and pay securely with M-Pesa.",
  keywords: [
    "JKIA airport pickup",
    "Nairobi airport transfer",
    "airport pickup Nairobi",
    "airport transfer Kenya",
    "book airport pickup Nairobi",
  ],
  robots: { index: true, follow: true },
  alternates: {
    canonical: surfaceUrl("airport"),
  },
  openGraph: {
    title: "Nairobi Airport Pickup & Transfers | Cosmara",
    description:
      "Arrange a Nairobi airport transfer with a configured route fare, flight tracking details and secure M-Pesa payment.",
    url: surfaceUrl("airport"),
    type: "website",
    images: ["/hero/car1.webp"],
  },
  twitter: {
    card: "summary_large_image",
    title: "JKIA Airport Pickup in Nairobi | Cosmara",
    description:
      "Book an airport pickup with an upfront route fare and secure M-Pesa payment.",
    images: ["/hero/car1.webp"],
  },
};

export default async function AirportPickupPage() {
  const rates = await getActiveAirportPickupRates();

  return (
    <main className="min-h-screen bg-background">
      <AirportLanding rates={rates} />
      <div id="book" className="scroll-mt-16">
        <AirportPickupClient rates={rates} />
      </div>
    </main>
  );
}
