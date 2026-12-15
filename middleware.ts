import { NextResponse, type NextRequest } from "next/server";
import { stripCredentialQueryParams } from "@/lib/auth/credential-query-guard";
import { TERMS_APP_PATH } from "@/lib/legal/paths";
import { TERMS_URL } from "@/lib/legal/terms-consent";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * /terms is the in-app path used by Beta Terms. The published Terms and
 * Conditions live on the website, so this path sends people there.
 */
function publishedTermsRedirect(request: NextRequest): NextResponse | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const pathname = request.nextUrl.pathname;
  const normalized =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  if (normalized !== TERMS_APP_PATH) return null;
  const response = NextResponse.redirect(TERMS_URL, 307);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function middleware(request: NextRequest) {
  // Credentials never belong in a URL. If a form was submitted natively before
  // hydration, redirect to the same page without credential-like params. Only
  // key names are inspected; values are never read or logged.
  if (request.method === "GET" || request.method === "HEAD") {
    const cleaned = stripCredentialQueryParams(request.nextUrl);
    if (cleaned) {
      const response = NextResponse.redirect(cleaned, 303);
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    }
  }

  const terms = publishedTermsRedirect(request);
  if (terms) return terms;

  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - image assets
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
