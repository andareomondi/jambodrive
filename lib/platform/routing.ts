import { SERVICE_KEYS, SERVICES, type ServiceKey } from "./registry";

/**
 * Pure routing decisions, shared by the proxy and the tests.
 *
 * A request's host says which service it is for:
 *   cosmara.co.ke/...        -> the root ("root"): the group hub and shared pages
 *   airport.cosmara.co.ke/.. -> a service: its pages are served from its basePath
 *   anything else            -> "unknown" (previews, IP addresses): paths work as they always did
 */

export type HostTarget = ServiceKey | "root" | "unknown";

export type RouteDecision =
  | { kind: "pass" }
  | { kind: "rewrite"; pathname: string }
  | { kind: "redirect"; url: string };

/** Served by the root app on every host. Sign-in and payments must work from any service. */
const SHARED_PREFIXES = ["/api", "/auth", "/_next", "/contact", "/faq", "/terms", "/dashboard", "/robots.txt", "/sitemap.xml"];

function isUnder(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

function isFileRequest(pathname: string): boolean {
  return /\.[a-z0-9]+$/i.test(pathname);
}

/** The live service whose folder owns this path, if any. */
export function serviceOwningPath(pathname: string): ServiceKey | null {
  return SERVICE_KEYS.find((key) => SERVICES[key].status === "live" && isUnder(pathname, SERVICES[key].basePath)) ?? null;
}

/** Maps a host header to the service it belongs to. */
export function hostTarget(hostHeader: string | null, rootHost: string): HostTarget {
  const host = (hostHeader ?? "").split(",")[0].split(":")[0].trim().toLowerCase();
  if (!host) return "unknown";
  if (host === rootHost || host === `www.${rootHost}`) return "root";

  const suffix = `.${rootHost}`;
  if (!host.endsWith(suffix)) return "unknown";
  const label = host.slice(0, -suffix.length);
  return SERVICE_KEYS.find((key) => SERVICES[key].status === "live" && SERVICES[key].subdomain === label) ?? "unknown";
}

function remainder(pathname: string, basePath: string): string {
  const rest = pathname.slice(basePath.length);
  return rest === "" ? "/" : rest;
}

/**
 * Decides what to do with one request.
 * - On the root: a path that belongs to a service (for example /cars or /dashboard/admin)
 *   redirects to that service's subdomain. Old links keep working.
 * - On a service: its own paths pass through; "/" and any other path are served from its
 *   basePath; a path that belongs to a different service redirects there.
 */
export function decideRoute(input: {
  pathname: string;
  search: string;
  host: HostTarget;
  urlFor: (service: ServiceKey, path: string, search: string) => string;
}): RouteDecision {
  const { pathname, search, host, urlFor } = input;
  if (isFileRequest(pathname) || host === "unknown") return { kind: "pass" };

  const owner = serviceOwningPath(pathname);

  if (host === "root") {
    if (owner) {
      return { kind: "redirect", url: urlFor(owner, remainder(pathname, SERVICES[owner].basePath), search) };
    }
    return { kind: "pass" };
  }

  if (owner) {
    if (owner === host) return { kind: "pass" };
    return { kind: "redirect", url: urlFor(owner, remainder(pathname, SERVICES[owner].basePath), search) };
  }

  if (SHARED_PREFIXES.some((prefix) => isUnder(pathname, prefix))) return { kind: "pass" };

  const base = SERVICES[host].basePath;
  return { kind: "rewrite", pathname: pathname === "/" ? base : `${base}${pathname}` };
}
