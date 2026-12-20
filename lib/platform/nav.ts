/**
 * Navigation logic shared by the navbar's desktop panel, mobile drawer and tests.
 * Pure functions only, no React. The service list itself comes from the registry.
 */

import { SERVICES, SERVICE_KEYS, type ServiceKey } from "@/lib/platform/registry";
import { surfaceUrl } from "@/lib/routing/surfaces";

export const CONTACT = {
  phone: "+254758500943",
  phoneLabel: "+254 758 500943",
  whatsapp: "https://wa.me/254758500943",
} as const;

/**
 * The service the visitor is in. The host wins because a subdomain is the service's own site;
 * the path is the fallback for local development, where every service shares one host.
 */
export function currentService(hostLabel: string, pathname: string): ServiceKey | null {
  const byHost = SERVICE_KEYS.find((key) => SERVICES[key].subdomain === hostLabel);
  if (byHost) return byHost;

  return (
    SERVICE_KEYS.find((key) => {
      const base = SERVICES[key].basePath;
      return pathname === base || pathname.startsWith(`${base}/`);
    }) ?? null
  );
}

export type NavAction =
  | { kind: "link"; label: string; href: string }
  | { kind: "cart"; href: string };

/** The one primary action for the current page. Staff tools have none. */
export function primaryAction(service: ServiceKey | null): NavAction | null {
  switch (service) {
    case "airport":
      return { kind: "link", label: "Book a pickup", href: surfaceUrl("airport") };
    case "weddings":
      return { kind: "link", label: "Plan your wedding", href: surfaceUrl("weddings") };
    case "tours":
      return { kind: "link", label: "Request a tour", href: surfaceUrl("tours") };
    case "shop":
      return { kind: "cart", href: surfaceUrl("shop", "/cart") };
    case "admin":
    case "facilitator":
      return null;
    case "cars":
    case "gallery":
    default:
      return { kind: "link", label: "Book now", href: surfaceUrl("cars") };
  }
}

/** First name for the account button: the profile name, else the start of the email. */
export function firstName(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): string {
  const meta = user.user_metadata ?? {};
  const full = [meta.full_name, meta.name].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );
  const source = full ?? user.email?.split("@")[0] ?? "";
  const first = source.trim().split(/[\s._-]+/)[0] ?? "";
  if (!first) return "Account";
  return first.charAt(0).toUpperCase() + first.slice(1);
}
