import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCarById, getAvailableCars } from "@/lib/services/cars";
import { getApprovedReviewsForCar } from "@/lib/services/reviews";
import { CarDetailsClient } from "@/components/cars/car-details-client";
import type { Metadata } from "next";
import type { Car, RentalSearch } from "@/types";
import { surfaceUrl } from "@/lib/routing/surfaces";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function getSearchString(
  params: { [key: string]: string | string[] | undefined },
  key: string,
) {
  const value = params[key];
  return typeof value === "string" ? value : undefined;
}

export const dynamic = "force-dynamic";
export const revalidate = 900;

export async function generateStaticParams() {
  try {
    const cars = await getAvailableCars();
    return cars.map((car) => ({
      id: car.id.toString(),
    }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  try {
    const car = await getCarById(id);
    const description =
      car.description?.replace(/\s+/g, " ").trim().slice(0, 155) ||
      `Explore the ${car.year} ${car.name} ${car.model} for hire in Nairobi, Kenya. Check availability, daily rate and vehicle details with Cosmara.`;
    const image = car.image ?? car.images?.[0] ?? "/hero/car1.webp";
    return {
      title: `${car.name} ${car.model} for Hire in Nairobi`,
      description,
      alternates: {
        canonical: surfaceUrl("cars", `/${encodeURIComponent(id)}`),
      },
      openGraph: {
        title: `${car.name} ${car.model} Car Hire | Cosmara Nairobi`,
        description,
        url: surfaceUrl("cars", `/${encodeURIComponent(id)}`),
        type: "website",
        images: [image],
      },
      twitter: {
        card: "summary_large_image",
        title: `${car.name} ${car.model} for Hire in Nairobi`,
        description,
        images: [image],
      },
    };
  } catch {
    return { title: "Car Not Found" };
  }
}

async function CarDetailsData({
  paramsPromise,
  searchParamsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
  searchParamsPromise: Props["searchParams"];
}) {
  const [{ id }, searchParams] = await Promise.all([
    paramsPromise,
    searchParamsPromise,
  ]);
  const rentalSearch: RentalSearch = {
    pickupDate: getSearchString(searchParams, "from"),
    returnDate: getSearchString(searchParams, "to"),
    pickupLocation: getSearchString(searchParams, "pickup_location"),
    returnLocation: getSearchString(searchParams, "dropoff_location"),
  };
  let car: Car;

  try {
    car = await getCarById(id);
  } catch {
    notFound();
  }

  const image = car.image ?? car.images?.[0] ?? "/hero/car1.webp";
  const vehicleData = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `${car.name} ${car.model}`,
    image: image.startsWith("http")
      ? image
      : `https://cosmara.co.ke/${image.replace(/^\/+/, "")}`,
    description:
      car.description ??
      `${car.name} ${car.model} available for hire in Nairobi, Kenya.`,
    serviceType: "Daily car rental",
    areaServed: [
      { "@type": "City", name: "Nairobi" },
      { "@type": "Country", name: "Kenya" },
    ],
    provider: { "@id": "https://cosmara.co.ke/#organization" },
    offers: {
      "@type": "Offer",
      url: surfaceUrl("cars", `/${encodeURIComponent(car.id)}`),
      price: car.price,
      priceCurrency: "KES",
      description: "Daily vehicle rental rate; confirm dates and availability when booking.",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: car.price,
        priceCurrency: "KES",
        unitText: "DAY",
      },
    },
  };

  const reviews = await getApprovedReviewsForCar(car.id);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(vehicleData).replace(/</g, "\\u003c"),
        }}
      />
      <CarDetailsClient car={car} rentalSearch={rentalSearch} reviews={reviews} />
    </>
  );
}

export default async function CarDetailsPage({ params, searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <CarDetailsData
        paramsPromise={params}
        searchParamsPromise={searchParams}
      />
    </Suspense>
  );
}
