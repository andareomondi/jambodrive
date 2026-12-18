import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectTarget } from "@/lib/auth/safe-redirect";
import { SERVICES, type ServiceKey } from "@/lib/platform/registry";
import {
  COOKIE_DOMAIN,
  ROOT_HOST,
  requestOrigin,
  surfaceUrl,
} from "@/lib/routing/surfaces";
import { ADMIN_ROLES, STAFF_ROLES } from "@/lib/auth/roles";
import type { ProfileRole } from "@/types";

/** Services anyone can browse without signing in. Admin and operations are staff-only. */
const PUBLIC_SERVICES: ServiceKey[] = [
  "cars",
  "airport",
  "weddings",
  "tours",
  "gallery",
];

/** Paths anyone can open without signing in, as seen by the app (after host routing). */
const PUBLIC_ROUTES = new Set([
  "/",
  "/contact",
  "/faq",
  "/terms",
  "/privacy",
  ...PUBLIC_SERVICES.map((key) => SERVICES[key].basePath),
  "/auth/login",
  "/auth/sign-up",
  "/auth/sign-up-success",
  "/auth/forgot-password",
  "/auth/update-password",
  "/auth/confirm",
  "/auth/callback",
  "/auth/error",
]);

const PUBLIC_PREFIXES = [
  "/cars/",
  "/api/paystack/",
  "/_next/",
  "/favicon",
  "/hero/",
  "/car/",
];

const AUTH_ONLY_ROUTES = new Set([
  "/auth/login",
  "/auth/sign-up",
  "/auth/forgot-password",
]);

/** Which role may open each service folder. */
const ROLE_ROUTES: { prefix: string; roles: ProfileRole[] }[] = [
  { prefix: SERVICES.admin.basePath, roles: ADMIN_ROLES },
  { prefix: SERVICES.facilitator.basePath, roles: STAFF_ROLES },
];

function isPublic(pathname: string): boolean {
  return (
    PUBLIC_ROUTES.has(pathname) ||
    PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

function fallbackFor(role: ProfileRole | null): string {
  if (role === "facilitator") return surfaceUrl("facilitator");
  return surfaceUrl("main", "/dashboard");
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

  const base = rewriteTo
    ? NextResponse.rewrite(rewriteTo, { request })
    : NextResponse.next({ request });

  if (isPublic(pathname)) return base;

  const isPrefetch =
    request.headers.get("purpose") === "prefetch" ||
    request.headers.get("next-router-prefetch") === "1";
  if (isPrefetch) return base;

  const supabaseResponse = base;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
    {
      cookieOptions: COOKIE_DOMAIN
        ? { domain: COOKIE_DOMAIN, path: "/" }
        : undefined,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Write every refreshed cookie to the same response. Recreating the
          // response would drop cookies set earlier in this request.
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    // A failed check that is not "no session" (Supabase briefly unreachable, for example)
    // must not sign someone out of an ordinary page. Pages still check their own access,
    // and role-restricted areas always keep the strict check below.
    const transientFailure =
      Boolean(userError) && userError?.name !== "AuthSessionMissingError";
    const roleRestricted = ROLE_ROUTES.some(({ prefix }) =>
      pathname.startsWith(prefix),
    );
    if (transientFailure && !roleRestricted) return supabaseResponse;

    // Sign-in always happens on the root domain. The return address is absolute, so the
    // customer comes back to the service they asked for.
    const loginUrl = new URL(surfaceUrl("main", "/auth/login"));
    loginUrl.searchParams.set(
      "returnUrl",
      `${origin}${request.nextUrl.pathname}${search}`,
    );
    return NextResponse.redirect(loginUrl);
  }

  if (AUTH_ONLY_ROUTES.has(pathname)) {
    const target = safeRedirectTarget(
      request.nextUrl.searchParams.get("returnUrl"),
      surfaceUrl("main", "/dashboard"),
      ROOT_HOST,
    );
    return NextResponse.redirect(
      /^https?:\/\//.test(target) ? target : new URL(target, origin),
    );
  }

  const matchedRole = ROLE_ROUTES.find(({ prefix }) =>
    pathname.startsWith(prefix),
  );
  if (matchedRole) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const userRole = (profile?.role ?? null) as ProfileRole | null;
    const allowed = userRole !== null && matchedRole.roles.includes(userRole);
    if (!allowed) {
      return NextResponse.redirect(new URL(fallbackFor(userRole), origin));
    }
  }

  return supabaseResponse;
}
