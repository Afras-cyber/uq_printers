import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const ADMIN_LOGIN = "/admin/login";

// Layer 1 of the 3-layer admin gate (proxy → admin layout → RLS). Customers never have a
// Supabase session, so the proxy only runs on /admin.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const { response, userId } = await updateSession(request);

  let result = response;
  if (!userId && pathname !== ADMIN_LOGIN) {
    const loginUrl = new URL(ADMIN_LOGIN, request.url);
    loginUrl.searchParams.set("next", pathname + search);
    result = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) {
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
