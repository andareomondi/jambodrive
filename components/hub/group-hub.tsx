import Link from "next/link";
import { Suspense } from "react";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { listedServices, type ListedService } from "@/lib/platform/registry";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { getRecentApprovedReviews } from "@/lib/services/reviews";
import { getGalleryEvents } from "@/lib/services/gallery";
import { getShopProducts } from "@/lib/services/shop";
import { ServiceGrid } from "@/components/hub/service-grid";
import { StarRating } from "@/components/reviews/star-rating";

/**
 * The group landing page. The hero is sent straight away: it does not wait for the
 * database. The service photos and customer reviews stream in behind it, so the
 * largest image on the page paints as soon as the server responds.
 */
export function GroupHub() {
  const services = listedServices();

  return (
    <div className="min-h-screen bg-background">
      <div className="relative">
        <HeroCarousel />
      </div>

      <section id="services" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <div className="mb-10 max-w-2xl">
          <h2 className="font-display text-3xl font-medium tracking-tight text-foreground md:text-4xl">Our services</h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Each service has its own page, and your Cosmara account works in all of them.
          </p>
        </div>
        <Suspense fallback={<div className="min-h-[32rem]" aria-hidden="true" />}>
          <ServicesGrid services={services} />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <Reviews />
      </Suspense>

      <section className="border-t border-border bg-secondary/30">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-2xl font-medium text-foreground">One sign-in across Cosmara</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Your bookings, requests and payments follow your account from one service to the next.
            </p>
          </div>
          <Link
            href={surfaceUrl("main", "/dashboard")}
            className="inline-flex items-center rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            Go to my account
          </Link>
        </div>
      </section>
    </div>
  );
}

async function ServicesGrid({ services }: { services: ListedService[] }) {
  const [galleryEvents, shopProducts] = await Promise.all([
    getGalleryEvents(0, 12).catch(() => []),
    getShopProducts().catch(() => []),
  ]);
  const shopPhotos = shopProducts.map((product) => product.photo_url).filter((url): url is string => Boolean(url));
  const galleryImages = galleryEvents.map((event) => event.image_url).filter(Boolean);

  return <ServiceGrid services={services} galleryImages={galleryImages} shopPhotos={shopPhotos} />;
}

async function Reviews() {
  const recentReviews = await getRecentApprovedReviews(6).catch(() => []);
  if (recentReviews.length === 0) return null;

  return (
    <section className="border-t border-border">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="font-display text-3xl font-medium tracking-tight text-foreground md:text-4xl">What customers say</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {recentReviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-border bg-card p-6">
              <StarRating value={review.rating} size={14} />
              {review.title && <p className="mt-3 font-semibold text-foreground">{review.title}</p>}
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{review.comment}</p>
              <p className="mt-4 text-xs font-medium text-accent">{review.author_name ?? "Cosmara customer"}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
