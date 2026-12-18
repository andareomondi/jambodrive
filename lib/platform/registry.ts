/**
 * The service registry: the one list of Cosmara services.
 *
 * Every service lives on its own subdomain of the root domain, and all of them share
 * one account and one payment system. The hub page, the navigation, the sitemap and
 * the routing all read from this file. To add a service, follow docs/ADDING-A-SERVICE.md.
 *
 * This file must stay free of React and Node imports: the proxy (edge routing) reads it too.
 */

export const SERVICE_KEYS = [
  "cars",
  "airport",
  "weddings",
  "tours",
  "gallery",
  "shop",
  "admin",
  "facilitator",
] as const;

export type ServiceKey = (typeof SERVICE_KEYS)[number];

/**
 * "live": the subdomain is routed and the service appears as open.
 * "coming_soon": listed on the hub as a teaser, with no subdomain routing yet.
 */
export type ServiceStatus = "live" | "coming_soon";

export interface ServiceDefinition {
  /** Shown to customers. */
  name: string;
  /** The label before the root domain: `<subdomain>.cosmara.co.ke`. Unique. */
  subdomain: string;
  status: ServiceStatus;
  /**
   * The folder under app/ that serves this service, for example "/airport-pickup".
   * Requests to the subdomain are rewritten into this folder. Unique.
   */
  basePath: string;
  /** Short line for cards and menus. */
  tagline: string;
  /** One or two sentences for the hub card. */
  description: string;
  /** False keeps the service off the public hub and menus (staff tools). */
  listed: boolean;
  /** Key into components/platform/service-icons.tsx. */
  icon: string;
}

export const SERVICES: Record<ServiceKey, ServiceDefinition> = {
  cars: {
    name: "Car Hire",
    subdomain: "cars",
    status: "live",
    basePath: "/cars",
    tagline: "Self-drive and chauffeured vehicles",
    description:
      "Browse economy, SUV, executive and safari vehicles, hire by the day, and pay securely online.",
    listed: true,
    icon: "car",
  },
  airport: {
    name: "Airport Pickups",
    subdomain: "airport",
    status: "live",
    basePath: "/airport-pickup",
    tagline: "Punctual transfers from JKIA and other airports",
    description:
      "Book a Nairobi airport pickup with an upfront fare, flight details and secure payment.",
    listed: true,
    icon: "plane",
  },
  weddings: {
    name: "Wedding Transport",
    subdomain: "weddings",
    status: "live",
    basePath: "/wedding-events",
    tagline: "Wedding cars and convoys",
    description:
      "Share your date, budget and style, and receive a tailored wedding transport quote.",
    listed: true,
    icon: "heart",
  },
  tours: {
    name: "Tours & Excursions",
    subdomain: "tours",
    status: "live",
    basePath: "/tours",
    tagline: "Safari, coast and day trips",
    description:
      "Discover Kenya with tailored safari, coast and day-trip ideas, and request an itinerary.",
    listed: true,
    icon: "map",
  },
  gallery: {
    name: "Gallery",
    subdomain: "gallery",
    status: "live",
    basePath: "/gallery",
    tagline: "Fleet and event photos",
    description: "See our vehicles and past events before you book.",
    listed: true,
    icon: "image",
  },
  shop: {
    name: "Shop",
    subdomain: "shop",
    status: "live",
    basePath: "/shop",
    tagline: "Handmade goods from Maasai Market makers",
    description:
      "Order handmade products from Maasai Market makers in size or colour options, made to order and delivered across Kenya or collected from our office.",
    listed: true,
    icon: "bag",
  },
  admin: {
    name: "Admin",
    subdomain: "admin",
    status: "live",
    basePath: "/dashboard/admin",
    tagline: "Group administration",
    description: "Staff console for bookings, fleet and services.",
    listed: false,
    icon: "shield",
  },
  facilitator: {
    name: "Operations",
    subdomain: "facilitator",
    status: "live",
    basePath: "/dashboard/facilitator",
    tagline: "Returns and arrivals",
    description: "Vehicle returns, inspections and airport arrivals for staff.",
    listed: false,
    icon: "clipboard",
  },
};

export interface ListedService extends ServiceDefinition {
  key: ServiceKey;
}

/** Services shown on the hub and in the navigation, in registry order. */
export function listedServices(): ListedService[] {
  return SERVICE_KEYS.filter((key) => SERVICES[key].listed).map((key) => ({ key, ...SERVICES[key] }));
}
