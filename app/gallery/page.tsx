import type { Metadata } from "next";
import { Suspense } from "react";
import { getGalleryEvents, getCarGalleryImages } from "@/lib/services/gallery";
import { GalleryClient } from "@/components/gallery/gallery-client";
import { BackToHome } from "@/components/layout/back-to-home";
import { surfaceUrl } from "@/lib/routing/surfaces";

export const revalidate = 900; // Enable ISR for fast edge delivery

export const metadata: Metadata = {
  title: "Car Hire Fleet Photos in Nairobi, Kenya",
  description:
    "View Cosmara rental cars in Nairobi, Kenya, including premium vehicles and event transport. Explore fleet photos before you book.",
  alternates: {
    canonical: surfaceUrl("gallery"),
  },
  openGraph: {
    title: "Cosmara Car Rental Fleet Gallery | Nairobi, Kenya",
    description:
      "See photos of Cosmara's car hire fleet and event transport in Nairobi and across Kenya.",
    url: surfaceUrl("gallery"),
    type: "website",
    images: ["/hero/car1.webp"],
  },
};

async function GalleryContent() {
  const limit = 12;
  const [carImages, events] = await Promise.all([
    getCarGalleryImages(0, limit),
    getGalleryEvents(0, limit).catch(() => []),
  ]);

  return (
    <GalleryClient
      initialCarImages={carImages}
      initialEvents={events}
      limit={limit}
    />
  );
}

export default function GalleryPage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
      </div>
      <Suspense
        fallback={
          <div className="min-h-[70vh] flex items-center justify-center bg-background">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        <GalleryContent />
      </Suspense>
    </main>
  );
}
