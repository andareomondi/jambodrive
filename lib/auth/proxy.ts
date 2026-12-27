import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectTarget } from "@/lib/auth/safe-redirect";
import { SERVICES, type ServiceKey } from "@/lib/platform/registry";
import { ROOT_HOST, requestOrigin, surfaceUrl } from "@/lib/routing/surfaces";
import { ADMIN_ROLES, STAFF_ROLES } from "@/lib/auth/roles";
import type { SessionUser } from "@/lib/auth/session";
import type { ProfileRole } from "@/types";

/** Services anyone can browse without signing in. Admin and operations are staff-only. */
const PUBLIC_SERVICES: ServiceKey[] = ["cars", "airport", "weddings", "tours", "gallery", "shop"];

/** Paths anyone can open without signing in, as seen by the app (after host routing). */
const PUBLIC_ROUTES = new Set([
  "/",
  "/contact",
  "/faq",
  "/partners",
  "/terms",
  "/privacy",
  ...PUBLIC_SERVICES.map((key) => SERVICES[key].basePath),
  "/auth/login",
  "/auth/sign-up",
  "/auth/sign-up-success",
  "/auth/forgot-password",
  "/auth/reset",
  "/auth/verify",
  "/auth/error",
]);

const PUBLIC_PREFIXES = ["/cars/", "/shop/", "/api/paystack/", "/_next/", "/favicon", "/hero/", "/car/"];

const AUTH_ONLY_ROUTES = new Set(["/auth/login", "/auth/sign-up", "/auth/forgot-password"]);

/** Which role may open each service folder. */
const ROLE_ROUTES: { prefix: string; roles: ProfileRole[] }[] = [
  { prefix: SERVICES.admin.basePath, roles: ADMIN_ROLES },
  { prefix: SERVICES.facilitator.basePath, roles: STAFF_ROLES },
];

const ACCESS_COOKIE = "cosmara_access";
const REFRESH_COOKIE = "cosmara_refresh";

function isPublic(pathname: string): boolean {
  return PUBLIC_ROUTES.has(pathname) || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function fallbackFor(role: ProfileRole | null): string {
  if (role === "facilitator") return surfaceUrl("facilitator");
  return surfaceUrl("main", "/dashboard");
}

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
}

/** Name and value of a Set-Cookie header, without its attributes. */
function parseSetCookie(header: string): [string, string] {
  const [pair] = header.split(";");
  const eq = pair.indexOf("=");
  return [pair.slice(0, eq).trim(), pair.slice(eq + 1).trim()];
}

type Session = {
  user: SessionUser | null;
  /** Set-Cookie headers from a refresh, to pass on to the browser. */
  setCookies: string[];
  /** The Cookie header to use for the rest of this request, after any refresh. */
  cookieHeader: string;
  /** True when the backend could not be reached, so the answer is unknown. */
  unreachable: boolean;
};

/**
 * Reads the session from the backend. An expired access token is renewed with the refresh
 * cookie; the new cookies are returned so they reach both the browser and this request.
 */
async function readSession(request: NextRequest): Promise<Session> {
  const base = apiBase();
  const cookieMap = new Map(request.cookies.getAll().map((c) => [c.name, c.value]));
  const render = () => [...cookieMap].map(([k, v]) => `${k}=${v}`).join("; ");

  try {
    if (cookieMap.has(ACCESS_COOKIE)) {
      const me = await fetch(`${base}/api/v1/auth/me/`, {
        headers: { Cookie: render(), Accept: "application/json" },
        cache: "no-store",
      });
      if (me.ok) return { user: await me.json(), setCookies: [], cookieHeader: render(), unreachable: false };
    }

    if (cookieMap.has(REFRESH_COOKIE)) {
      const refresh = await fetch(`${base}/api/v1/auth/refresh/`, {
        method: "POST",
        headers: { Cookie: `${REFRESH_COOKIE}=${cookieMap.get(REFRESH_COOKIE)}`, Accept: "application/json" },
        cache: "no-store",
      });
      if (refresh.ok) {
        const setCookies = refresh.headers.getSetCookie();
        for (const header of setCookies) {
          const [name, value] = parseSetCookie(header);
          cookieMap.set(name, value);
        }
        return { user: await refresh.json(), setCookies, cookieHeader: render(), unreachable: false };
      }
      // A refresh the backend rejects means the session has ended.
      return { user: null, setCookies: [], cookieHeader: render(), unreachable: false };
    }
    return { user: null, setCookies: [], cookieHeader: render(), unreachable: false };
  } catch {
    return { user: null, setCookies: [], cookieHeader: render(), unreachable: true };
  }
}

function withSession(request: NextRequest, cookieHeader: string) {
  const headers = new Headers(request.headers);
  headers.set("cookie", cookieHeader);
  return { request: { headers } };
}

function attach(response: NextResponse, setCookies: string[]) {
  for (const header of setCookies) response.headers.append("set-cookie", header);
  return response;
}

/**
 * Checks the session and applies the access rules.
 * `rewriteTo` is set when host routing has moved the request into a service folder.
 * The access rules then run against that internal path, so they are the same on
 * every host.
 */
export async function updateSession(request: NextRequest, rewriteTo?: URL) {
  const search = request.nextUrl.search;
  const pathname = rewriteTo ? rewriteTo.pathname : request.nextUrl.pathname;
  const origin = requestOrigin(request);

  // Static files and images pass straight through.
  if (/\.[a-z0-9]+$/i.test(pathname)) return NextResponse.next({ request });

  if (isPublic(pathname)) {
    return rewriteTo ? NextResponse.rewrite(rewriteTo, { request }) : NextResponse.next({ request });
  }

  const isPrefetch =
    request.headers.get("purpose") === "prefetch" || request.headers.get("next-router-prefetch") === "1";

  const session = await readSession(request);
  const next = (target?: URL) =>
    target
      ? NextResponse.rewrite(target, withSession(request, session.cookieHeader))
      : NextResponse.next(withSession(request, session.cookieHeader));

  const base = rewriteTo ? next(rewriteTo) : next();
  if (isPrefetch) return attach(base, session.setCookies);

  const user = session.user;

  if (!user) {
    // A failed check that is not "no session" (the backend briefly unreachable, for example)
    // must not sign someone out of an ordinary page. Pages still check their own access,
    // and role-restricted areas always keep the strict check below.
    const roleRestricted = ROLE_ROUTES.some(({ prefix }) => pathname.startsWith(prefix));
    if (session.unreachable && !roleRestricted) return attach(base, session.setCookies);

    // Sign-in always happens on the root domain. The return address is absolute, so the
    // customer comes back to the service they asked for.
    const loginUrl = new URL(surfaceUrl("main", "/auth/login"));
    loginUrl.searchParams.set("returnUrl", `${origin}${request.nextUrl.pathname}${search}`);
    return attach(NextResponse.redirect(loginUrl), session.setCookies);
  }

  if (AUTH_ONLY_ROUTES.has(pathname)) {
    const target = safeRedirectTarget(request.nextUrl.searchParams.get("returnUrl"), surfaceUrl("main", "/dashboard"), ROOT_HOST);
    const redirect = NextResponse.redirect(/^https?:\/\//.test(target) ? target : new URL(target, origin));
    return attach(redirect, session.setCookies);
  }

  const matchedRole = ROLE_ROUTES.find(({ prefix }) => pathname.startsWith(prefix));
  if (matchedRole) {
    const allowed = matchedRole.roles.includes(user.role);
    if (!allowed) {
      return attach(NextResponse.redirect(new URL(fallbackFor(user.role), origin)), session.setCookies);
    }
  }

  return attach(base, session.setCookies);
}
