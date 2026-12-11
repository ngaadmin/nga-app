import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";

describe("security headers", () => {
  it("hides the framework header", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("sends the hardening headers on every path, with CSP report-only", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const all = rules.find((rule) => rule.source === "/:path*");
    expect(all).toBeDefined();
    const map = new Map(all!.headers.map((h) => [h.key, h.value]));
    expect(map.get("X-Content-Type-Options")).toBe("nosniff");
    expect(map.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(map.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(map.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(map.has("Content-Security-Policy")).toBe(false);
    const csp = map.get("Content-Security-Policy-Report-Only") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
  });
});
