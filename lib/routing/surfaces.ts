/**
 * Surfaces are the public entry points of the app. Each service has its own
 * subdomain. Car hire stays on the root domain, because it is the main shop.
 *
 *   cosmara.co.ke                -> main        (car hire, home, contact, FAQ)
 *   tours.cosmara.co.ke          -> tours       (served from /tours)
 *   airport.cosmara.co.ke        -> airport     (served from /airport-pickup)
 *   weddings.cosmara.co.ke       -> weddings    (served from /wedding-events)
 *   gallery.cosmara.co.ke        -> gallery     (served from /gallery)
 *   admin.cosmara.co.ke          -> admin       (served from /dashboard/admin)
 *   facilitator.cosmara.co.ke    -> facilitator (served from /dashboard/facilitator)
 *
 * In development the root is localhost:3000 and subdomains use the
 * `*.localhost` form, which modern browsers resolve to 127.0.0.1.
 */

export type Surface = "main" | "gallery" | "admin" | "facilitator" | "tours" | "airport" | "weddings";
type SubSurface = Exclude<Surface, "main">;

const RAW_ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim() || "localhost:3000";
export const ROOT_HOST = RAW_ROOT.split(":")[0];
export const IS_LOCAL_ROOT = ROOT_HOST === "localhost";
const PROTOCOL = IS_LOCAL_ROOT ? "http" : "https";

/** Cookies are shared across subdomains only when scoped to the root domain. */
export const COOKIE_DOMAIN = IS_LOCAL_ROOT ? undefined : `.${ROOT_HOST}`;

/** The internal path each subdomain serves. Visiting it on the main domain redirects to the subdomain. */
export const SURFACE_PREFIX: Record<SubSurface, string> = {
  gallery: "/gallery",
  admin: "/dashboard/admin",
  facilitator: "/dashboard/facilitator",
  tours: "/tours",
  airport: "/airport-pickup",
  weddings: "/wedding-events",
};

const SUBDOMAIN_LABEL: Record<SubSurface, string> = {
  gallery: "gallery",
  admin: "admin",
  facilitator: "facilitator",
  tours: "tours",
  airport: "airport",
  weddings: "weddings",
};

export function surfaceOrigin(surface: Surface): string {
  if (surface === "main") return `${PROTOCOL}://${RAW_ROOT}`;
  return `${PROTOCOL}://${SUBDOMAIN_LABEL[surface]}.${RAW_ROOT}`;
}

/** Absolute URL to a path on a surface, e.g. surfaceUrl("tours") or surfaceUrl("main", "/cars"). */
export function surfaceUrl(surface: Surface, path = "/"): string {
  return `${surfaceOrigin(surface)}${path === "/" ? "" : path}`;
}

/** Works out which surface a request host belongs to. */
export function surfaceFromHost(host: string | null | undefined): Surface {
  const hostname = (host ?? "").split(":")[0].toLowerCase();
  for (const surface of Object.keys(SUBDOMAIN_LABEL) as SubSurface[]) {
    if (hostname === `${SUBDOMAIN_LABEL[surface]}.${ROOT_HOST}`) return surface;
  }
  return "main";
}

/** The surface behind an internal path, or null for paths that belong to the main site. */
export function internalSurfaceForPath(pathname: string): SubSurface | null {
  for (const surface of Object.keys(SURFACE_PREFIX) as SubSurface[]) {
    const prefix = SURFACE_PREFIX[surface];
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return surface;
  }
  return null;
}
