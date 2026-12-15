import { NextResponse, type NextRequest } from "next/server";
import { isSessionExpired } from "@/features/admin/auth/rules";
import { updateSession } from "@/lib/supabase/proxy";

const ADMIN_LOGIN = "/admin/login";

// Layer 1 of the 3-layer admin gate (proxy → admin layout → RLS). Customers never have a
// Supabase session, so the proxy only runs on /admin. It checks only that a verified session
// exists and is younger than 12 hours; staff status and 2FA are checked by the layout.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await updateSession(request);

  let expired = false;
  if (session.claims && isSessionExpired(session.claims)) {
    await session.supabase.auth.signOut({ scope: "local" }); // clears the auth cookies
    expired = true;
  }
  const signedIn = Boolean(session.claims) && !expired;

  let result = session.response();
  if (!signedIn && !pathname.startsWith(ADMIN_LOGIN)) {
    const loginUrl = new URL(ADMIN_LOGIN, request.url);
    loginUrl.searchParams.set("next", pathname + search);
    if (expired) loginUrl.searchParams.set("reason", "expired");
    result = NextResponse.redirect(loginUrl);
    for (const cookie of session.response().cookies.getAll()) {
      result.cookies.set(cookie);
    }
  }

  result.headers.set("Cache-Control", "no-store");
  result.headers.set("X-Robots-Tag", "noindex, nofollow");
  return result;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
