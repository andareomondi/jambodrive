/**
 * Every service lives on the main domain under its own path. There are no
 * subdomains.
 *
 *   cosmara.co.ke/                 main        (car hire, home, contact, FAQ)
 *   cosmara.co.ke/tours            tours
 *   cosmara.co.ke/airport-pickup   airport
 *   cosmara.co.ke/wedding-events   weddings
 *   cosmara.co.ke/gallery          gallery
 *   cosmara.co.ke/dashboard/admin  admin
 *   cosmara.co.ke/dashboard/facilitator  facilitator
 */

export type Surface = "main" | "gallery" | "admin" | "facilitator" | "tours" | "airport" | "weddings";

const RAW_ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim() || "localhost:3000";
export const ROOT_HOST = RAW_ROOT.split(":")[0];
export const IS_LOCAL_ROOT = ROOT_HOST === "localhost";
const PROTOCOL = IS_LOCAL_ROOT ? "http" : "https";

/** Cookies are scoped to the root domain, so sign-in carries across every path. */
export const COOKIE_DOMAIN = IS_LOCAL_ROOT ? undefined : `.${ROOT_HOST}`;

/** The path each service is served from. The main site has no prefix. */
export const SURFACE_PREFIX: Record<Exclude<Surface, "main">, string> = {
  gallery: "/gallery",
  admin: "/dashboard/admin",
  facilitator: "/dashboard/facilitator",
  tours: "/tours",
  airport: "/airport-pickup",
  weddings: "/wedding-events",
};

const SURFACE_BASE: Record<Surface, string> = {
  main: "",
  ...SURFACE_PREFIX,
};

/** Site-relative path to a page on a surface, e.g. surfacePath("tours") or surfacePath("main", "/cars"). */
export function surfacePath(surface: Surface, path = "/"): string {
  const suffix = path === "/" ? "" : path;
  return `${SURFACE_BASE[surface]}${suffix}` || "/";
}

/** Absolute URL to a page on a surface, for emails, sitemaps and canonical links. */
export function surfaceUrl(surface: Surface, path = "/"): string {
  return `${PROTOCOL}://${RAW_ROOT}${surfacePath(surface, path)}`;
}

/**
 * The public origin of the request, for building redirects. Never use request.url
 * for this: behind a reverse proxy it can be the server's internal address.
 * APP_PUBLIC_URL wins when it is set.
 */
export function requestOrigin(request: { headers: Headers; nextUrl: { origin: string } }): string {
  const configured = (process.env.APP_PUBLIC_URL ?? "").trim().replace(/\/$/, "");
  if (configured) return configured;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? (IS_LOCAL_ROOT ? "http" : "https");
  return host ? `${proto}://${host}` : request.nextUrl.origin;
}
