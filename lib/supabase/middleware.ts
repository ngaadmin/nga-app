import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicAppPath } from "@/lib/auth/public-routes";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/keys";
import { shouldRefreshSupabaseSession } from "@/lib/supabase/session-freshness";

export async function updateSession(request: NextRequest) {
  // Do not refresh Auth cookies on sign-out; that would undo cookie deletion.
  // Public pages such as /privacy and /beta/start must render for guests and signed-in users.
  if (
    request.nextUrl.pathname === "/api/auth/sign-out" ||
    isPublicAppPath(request.nextUrl.pathname)
  ) {
    return NextResponse.next({ request });
  }

  // A still-valid access token does not need a JWKS or refresh round trip.
  // Near expiry (and unreadable cookies) fall through to getClaims() below.
  if (!shouldRefreshSupabaseSession(request.cookies.getAll())) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    getSupabaseUrl(),
    getSupabaseAnonKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Refresh the auth token if needed. Do not add logic between
  // createServerClient and getClaims() — that can cause random logouts.
  await supabase.auth.getClaims();

  return supabaseResponse;
}
