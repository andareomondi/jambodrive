import type { Metadata } from "next";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { getCars } from "@/lib/services/cars";
import { WeddingEventClient } from "@/components/wedding/wedding-event-client";
import { WeddingsLanding } from "@/components/services/landings";

export const metadata: Metadata = {
  title: "Wedding Transport & Car Hire in Nairobi, Kenya",
  description:
    "Plan wedding transport with Cosmara. Share your event date, budget, preferred vehicle types and colour scheme to request a tailored wedding car hire quote in Nairobi, Kenya.",
  keywords: [
    "wedding transport Nairobi",
    "wedding car hire Nairobi",
    "wedding cars Kenya",
    "wedding event transport Kenya",
    "wedding vehicle hire Nairobi",
  ],
  alternates: { canonical: surfaceUrl("weddings") },
  openGraph: {
    title: "Wedding Transport & Car Hire in Nairobi | Cosmara",
    description:
      "Request a tailored wedding transport quote based on your event date, budget, preferred cars and colour scheme.",
    url: surfaceUrl("weddings"),
    type: "website",
    images: ["/car/7.jpeg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Wedding Transport & Car Hire in Nairobi | Cosmara",
    description:
      "Plan event transport and request a wedding car hire quote from Cosmara.",
    images: ["/car/7.jpeg"],
  },
};

export default async function WeddingEventsPage() {
  const cars = await getCars();

  return (
    <main className="min-h-screen bg-background">
      <WeddingsLanding />
      <div id="book" className="scroll-mt-16">
        <WeddingEventClient cars={cars} />
      </div>
    </main>
  );
}
