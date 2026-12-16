import Link from "next/link";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { serviceIcon } from "@/components/platform/service-icons";
import { listedServices, type ListedService } from "@/lib/platform/registry";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { getRecentApprovedReviews } from "@/lib/services/reviews";
import { StarRating } from "@/components/reviews/star-rating";
import { ServicePreview } from "@/components/hub/service-previews";

/** The group landing page: the Cosmara mark, what the group is, and one card per service. */
export async function GroupHub() {
  const services = listedServices();
  const recentReviews = await getRecentApprovedReviews(6);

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
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <ServiceCard key={service.key} service={service} />
          ))}
        </div>
      </section>

      {recentReviews.length > 0 && (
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
      )}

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

function ServiceCard({ service }: { service: ListedService }) {
  const Icon = serviceIcon(service.icon);
  const isLive = service.status === "live";

  const body = (
    <>
      <ServicePreview serviceKey={service.key} />
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h3 className="font-display text-2xl font-medium text-foreground">{service.name}</h3>
      </div>
      <p className="mt-2 text-sm font-medium text-accent">{service.tagline}</p>
      <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{service.description}</p>
      <span className="mt-6 text-sm font-semibold text-foreground">
        {isLive ? "Open " + service.name + " →" : "Coming soon"}
      </span>
    </>
  );

  if (!isLive) {
    return (
      <div className="flex flex-col rounded-2xl border border-dashed border-border bg-card/60 p-6 opacity-80">
        {body}
      </div>
    );
  }

  return (
    <Link
      href={surfaceUrl(service.key)}
      className="group flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md"
    >
      {body}
    </Link>
  );
}
