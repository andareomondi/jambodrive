import { SERVICES, type ServiceKey } from "@/lib/platform/registry";

/** "main" is the root domain (the hub, sign-in, shared pages). Every other surface is a service. */
export type Surface = "main" | ServiceKey;

const RAW_ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim() || "localhost:3000";
export const ROOT_HOST = RAW_ROOT.split(":")[0];
export const IS_LOCAL_ROOT = ROOT_HOST === "localhost";
const PROTOCOL = IS_LOCAL_ROOT ? "http" : "https";

/** Cookies are scoped to the root domain, so one sign-in covers every service subdomain. */
export const COOKIE_DOMAIN = IS_LOCAL_ROOT ? undefined : `.${ROOT_HOST}`;

/** The host name of a surface, e.g. "airport.cosmara.co.ke". */
export function surfaceHost(surface: Surface): string {
  return surface === "main" ? RAW_ROOT : `${SERVICES[surface].subdomain}.${RAW_ROOT}`;
}

/**
 * Absolute URL of a path on a surface. The path is relative to that surface, so
 * surfaceUrl("cars", "/123") is the car page for car 123, and surfaceUrl("main", "/faq")
 * is the FAQ. Use this for every link to another service, and for canonical URLs.
 */
export function surfaceUrl(surface: Surface, path = "/"): string {
  return `${PROTOCOL}://${surfaceHost(surface)}${path}`;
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
