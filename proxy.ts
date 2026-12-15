import { updateSession } from "@/lib/supabase/proxy";
import { decideRoute, hostTarget } from "@/lib/platform/routing";
import { ROOT_HOST, surfaceUrl } from "@/lib/routing/surfaces";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Every request passes through here. Host routing comes first: a service subdomain is
 * served from that service's folder, and an old path on the root domain is redirected to
 * its subdomain. Then the session and access rules run.
 */
export async function proxy(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const decision = decideRoute({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    host: hostTarget(host, ROOT_HOST),
    urlFor: (service, path, search) => `${surfaceUrl(service, path)}${search}`,
  });

  if (decision.kind === "redirect") {
    return NextResponse.redirect(decision.url, 301);
  }

  if (decision.kind === "rewrite") {
    const rewriteTo = request.nextUrl.clone();
    rewriteTo.pathname = decision.pathname;
    return await updateSession(request, rewriteTo);
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
