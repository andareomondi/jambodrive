import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import { serviceIcon } from "@/components/platform/service-icons";
import { listedServices, type ListedService } from "@/lib/platform/registry";
import { surfaceUrl } from "@/lib/routing/surfaces";

/** The group landing page: the Cosmara mark, what the group is, and one card per service. */
export function GroupHub() {
  const services = listedServices();

  return (
    <div className="min-h-screen bg-background">
      <section className="border-b border-border bg-gradient-to-b from-secondary/60 to-background">
        <div className="mx-auto flex max-w-4xl flex-col items-center px-4 py-20 text-center sm:px-6 md:py-28">
          <AppImage
            src="/favicon.ico"
            alt="Cosmara logo"
            width={96}
            height={96}
            priority
            className="rounded-full shadow-lg ring-1 ring-border"
          />
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.25em] text-accent">Cosmara Group</p>
          <h1 className="mt-4 font-display text-4xl font-medium tracking-tight text-foreground text-balance md:text-6xl">
            One family of services. One account.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
            Car hire, airport transfers, wedding transport, tours and the services we add next, all under one
            name. Sign in once and move between them.
          </p>
          <a
            href="#services"
            className="mt-10 inline-flex items-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            Explore our services
          </a>
        </div>
      </section>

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
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="mt-5 font-display text-2xl font-medium text-foreground">{service.name}</h3>
      <p className="mt-1 text-sm font-medium text-accent">{service.tagline}</p>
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
