import type { NextConfig } from "next";

/** Origin of a configured URL, or null when it is unset or not a valid URL. */
function originOf(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

/**
 * Content Security Policy, sent as Report-Only first so nothing can break.
 * Origins come from what the app really loads: its own files and fonts,
 * Supabase (API, storage pictures and audio, realtime), Vercel Web Analytics
 * (same-origin `/_vercel/insights`), and the Vercel preview toolbar. No Vimeo
 * or other third-party embeds are used.
 * Inline scripts and styles are allowed for now because Next.js and the
 * layout emit them; a nonce-based policy is a later step.
 */
function contentSecurityPolicy(): string {
  const supabase = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const mediaBase = originOf(process.env.NEXT_PUBLIC_ACADEMY_MEDIA_BASE);
  const supabaseHttp = supabase ?? "https://*.supabase.co";
  const supabaseWs = supabase
    ? supabase.replace(/^https:/, "wss:")
    : "wss://*.supabase.co";
  const media = mediaBase && mediaBase !== supabase ? [mediaBase] : [];
  const dev = process.env.NODE_ENV === "development";

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(dev ? ["'unsafe-eval'"] : []),
      "https://vercel.live",
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", supabaseHttp, ...media],
    "media-src": ["'self'", "blob:", supabaseHttp, ...media],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      supabaseHttp,
      supabaseWs,
      ...media,
      "https://vercel.live",
      "wss://*.pusher.com",
    ],
    "frame-src": ["'self'", "https://vercel.live"],
    "frame-ancestors": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // SAMEORIGIN, not DENY: the Launchpad handbook frames its own poster pages.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value: contentSecurityPolicy(),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      // HSTS is added by Vercel for the production domain and is left as is.
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, must-revalidate",
          },
        ],
      },
      {
        source: "/assets/illustrations/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/dashboard/vault-v2",
        destination: "/dashboard/vault",
        permanent: true,
      },
      {
        source: "/dashboard/vault-v2/:path*",
        destination: "/dashboard/vault",
        permanent: true,
      },
      {
        source: "/dashboard/engine",
        destination: "/dashboard/launchpad",
        permanent: true,
      },
      {
        source: "/dashboard/engine/:path*",
        destination: "/dashboard/launchpad",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
