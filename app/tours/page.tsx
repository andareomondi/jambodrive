import type { Metadata } from "next";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { ToursClient } from "@/components/tours/tours-client";
import { getTours } from "@/lib/services/tours";
import { ToursLanding } from "@/components/services/landings";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Kenya Tours & Excursions",
  description:
    "Discover Kenya with tailored safari, coast, nature and day-trip ideas from Cosmara. Explore tour inspiration and request an itinerary and quote for your dates.",
  keywords: [
    "Kenya tours",
    "Kenya safari tours",
    "Nairobi day trips",
    "Maasai Mara safari",
    "Amboseli tours",
    "Diani coast tours",
    "private tours Kenya",
  ],
  alternates: { canonical: surfaceUrl("tours") },
  openGraph: {
    title: "Kenya Tours & Excursions | Cosmara",
    description:
      "Find your kind of Kenya getaway, from wildlife safaris to coast escapes, and request a tailored itinerary.",
    url: surfaceUrl("tours"),
    type: "website",
    images: ["/tours/maasai-mara.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kenya Tours & Excursions | Cosmara",
    description:
      "Explore safari, coast, nature and day-trip inspiration across Kenya.",
    images: ["/tours/maasai-mara.jpg"],
  },
};

export default async function ToursPage() {
  const tours = await getTours();
  return (
    <main className="bg-neutral-950">
      <ToursLanding />
      <div id="book" className="scroll-mt-16">
        <ToursClient tours={tours} />
      </div>
    </main>
  );
}
