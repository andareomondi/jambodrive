import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";
import { safeRedirectTarget } from "@/lib/auth/safe-redirect";
import { ROOT_HOST, surfaceUrl } from "@/lib/routing/surfaces";

/** Where Google sends the visitor back after they approve sign-in. */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const providerError =
    searchParams.get("error_description") ?? searchParams.get("error");

  if (providerError) {
    redirect(`/auth/error?error=${encodeURIComponent(providerError)}`);
  }
  if (!code) {
    redirect(
      "/auth/error?error=Google sign-in did not complete. Please try again.",
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    redirect(`/auth/error?error=${encodeURIComponent(error.message)}`);
  }

  // Send the visitor back to where they were, such as an unfinished booking.
  const next = safeRedirectTarget(
    searchParams.get("next"),
    surfaceUrl("main", "/dashboard"),
    ROOT_HOST,
  );
  redirect(next);
}
