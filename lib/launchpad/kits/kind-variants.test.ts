import { describe, expect, it } from "vitest";
import { kitWordSets } from "@/lib/launchpad/kits/business-word-check";
import { BUNDLED_KITS, SERVICE_TEMPLATE } from "@/lib/launchpad/kits/kit-seed";
import { KIND_VARIANTS } from "@/lib/launchpad/kits/manifest";
import { KIND_KEY, fillServiceTemplate, type LaunchpadKit } from "@/lib/launchpad/kits/template";
import { validateKit } from "@/lib/launchpad/kits/validate";

const lawn = BUNDLED_KITS["lawn-mowing"] as LaunchpadKit;

describe("kit kind variants (TEST COPY)", () => {
  it("holds every listed service line as a kind variant with no product wording yet", () => {
    const text = JSON.stringify(SERVICE_TEMPLATE.payload);
    expect(KIND_VARIANTS.length).toBeGreaterThan(0);
    for (const v of KIND_VARIANTS) expect(text).toContain(`"$variant":"${v.id}"`);
    expect(text.split(`"${KIND_KEY}"`).length - 1).toBe(KIND_VARIANTS.length);
    const products: unknown[] = [];
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") {
        const o = v as Record<string, unknown>;
        if (KIND_KEY in o) products.push((o[KIND_KEY] as { product: unknown }).product);
        Object.values(o).forEach(walk);
      }
    };
    walk(SERVICE_TEMPLATE.payload);
    expect(products).toEqual(KIND_VARIANTS.map(() => null));
  });

  it("fills the service line when kind is missing or service", () => {
    const a = fillServiceTemplate(SERVICE_TEMPLATE, lawn);
    const b = fillServiceTemplate(SERVICE_TEMPLATE, { ...lawn, kind: "service" });
    expect(a.problems).toEqual([]);
    expect(JSON.stringify(b.payload)).toBe(JSON.stringify(a.payload));
    expect(JSON.stringify(a.payload)).not.toContain(KIND_KEY);
  });

  it("fails the validator for a product kit until each product line is written", () => {
    const result = validateKit(SERVICE_TEMPLATE, { ...lawn, kind: "product" }, undefined, kitWordSets(process.cwd()));
    expect(result.ok).toBe(false);
    expect(result.findings.filter((f) => f.check === "missing-variant")).toHaveLength(KIND_VARIANTS.length);
  });
});
