import { describe, expect, it } from "vitest";
import { kitWordSets } from "@/lib/launchpad/kits/business-word-check";
import { BUNDLED_KITS, SERVICE_TEMPLATE } from "@/lib/launchpad/kits/kit-seed";
import { KIND_VARIANTS } from "@/lib/launchpad/kits/manifest";
import { KIND_KEY, fillServiceTemplate, type LaunchpadKit } from "@/lib/launchpad/kits/template";
import { validateKit } from "@/lib/launchpad/kits/validate";

const lawn = BUNDLED_KITS["lawn-mowing"] as LaunchpadKit;
const jewelry = BUNDLED_KITS["handmade-jewelry"] as LaunchpadKit;

describe("kit kind variants (TEST COPY)", () => {
  it("holds every listed service line as a kind variant with both service and product text", () => {
    const text = JSON.stringify(SERVICE_TEMPLATE.payload);
    expect(KIND_VARIANTS.length).toBeGreaterThan(0);
    for (const v of KIND_VARIANTS) expect(text).toContain(`"$variant":"${v.id}"`);
    expect(text.split(`"${KIND_KEY}"`).length - 1).toBe(KIND_VARIANTS.length);
  });

  it("fills the service line when kind is missing or service", () => {
    const a = fillServiceTemplate(SERVICE_TEMPLATE, { ...lawn, kind: undefined });
    const b = fillServiceTemplate(SERVICE_TEMPLATE, { ...lawn, kind: "service" });
    expect(a.problems).toEqual([]);
    expect(JSON.stringify(b.payload)).toBe(JSON.stringify(a.payload));
    expect(JSON.stringify(a.payload)).not.toContain(KIND_KEY);
    const l3s3 = a.payload.floors.find((f) => f.level === 3)?.silvers.find((s) => s.id === "l3-s3");
    expect(l3s3?.bronzes.map((br) => br.id)).toEqual(["l3-s3-b1", "l3-s3-b2"]);
  });

  it("fills product variants and injects both Milestone 3 product bronzes for kind: product", () => {
    expect(jewelry.kind).toBe("product");
    const result = validateKit(SERVICE_TEMPLATE, jewelry, undefined, kitWordSets(process.cwd()));
    expect(result.ok).toBe(true);
    expect(result.payload.kind).toBe("product");
    expect(JSON.stringify(result.payload)).not.toContain(KIND_KEY);
    const l3s3 = result.payload.floors.find((f) => f.level === 3)?.silvers.find((s) => s.id === "l3-s3");
    expect(l3s3?.bronzes.map((br) => br.id)).toEqual(["l3-s3-b0", "l3-s3-b1", "l3-s3-b2", "l3-s3-b3"]);
  });

  it("fails the validator when a product kit is missing its Milestone 3 product slots", () => {
    const result = validateKit(SERVICE_TEMPLATE, { ...lawn, kind: "product" }, undefined, kitWordSets(process.cwd()));
    expect(result.ok).toBe(false);
    expect(result.findings.some((f) => f.check === "missing-slot" && f.where.startsWith("l3-product."))).toBe(true);
  });
});
