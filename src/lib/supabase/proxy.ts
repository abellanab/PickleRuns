import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { forwardedAuth } from "@/lib/supabase/forwarded-auth";

const PROTECTED_ROUTES = ["/create-run", "/history", "/account", "/dashboard"];
const AUTH_ROUTES = ["/login", "/signup"];

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_ROUTES.some((p) => pathname.startsWith(p));
  const isAuthRoute = AUTH_ROUTES.some((p) => pathname.startsWith(p));

  if (!isProtected && !isAuthRoute) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const { key, global } = forwardedAuth(request.headers);

  // Do not run code between createServerClient and getClaims().
  // A simple mistake could make it very hard to debug random logouts.
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    key,
    {
      ...(global ? { global } : {}),
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Local JWT verification avoids a network round trip per navigation; pages and routes still call getUser().
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims ?? null;

  function redirectWithSession(url: URL) {
    // getClaims can refresh or clear the session even when the next page is a redirect.
    const response = NextResponse.redirect(url);
    for (const cookie of supabaseResponse.cookies.getAll()) response.cookies.set(cookie);
    return response;
  }

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return redirectWithSession(url);
  }

  if (isAuthRoute && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.searchParams.delete("next");
    return redirectWithSession(url);
  }

  // IMPORTANT: return supabaseResponse as-is to avoid session desync.
  return supabaseResponse;
}
