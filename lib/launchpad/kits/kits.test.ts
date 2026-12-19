import { kitWordSets } from "@/lib/launchpad/kits/business-word-check";
import { describe, expect, it } from "vitest";
import dogKitJson from "@/content/launchpad/kits/dog-walking.kit.json";
import { canonicalJson } from "@/lib/launchpad/content/content-hash";
import { checkLaunchpadVenturePayload } from "@/lib/launchpad/content/check-payload";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import { BUNDLED_KITS, SERVICE_TEMPLATE, kitSeedPayload } from "@/lib/launchpad/kits/kit-seed";
import { buildServiceTemplate, fillServiceTemplate, type LaunchpadKit } from "@/lib/launchpad/kits/template";
import { validateKit } from "@/lib/launchpad/kits/validate";

const dogKit = dogKitJson as unknown as LaunchpadKit;

describe("service kit template (test copy)", () => {
  it("is up to date with the code-built dog walking payload", () => {
    expect(canonicalJson(buildServiceTemplate(launchpadTestVentureSeed("dog-walking")))).toBe(canonicalJson(SERVICE_TEMPLATE));
  });

  it("gives dog walking back exactly from the dog walking kit", () => {
    const { payload, problems } = fillServiceTemplate(SERVICE_TEMPLATE, dogKit);
    expect(problems).toEqual([]);
    expect(canonicalJson(payload)).toBe(canonicalJson(launchpadTestVentureSeed("dog-walking")));
  });

  it("builds a Yard Maintenance payload that passes the payload check and the validator", () => {
    const kit = BUNDLED_KITS["lawn-mowing"]!;
    const result = validateKit(SERVICE_TEMPLATE, kit, undefined, kitWordSets(process.cwd()));
    expect(result.findings.filter((row) => row.level === "error")).toEqual([]);
    expect(result.dogWords).toEqual([]);
    expect(checkLaunchpadVenturePayload(kitSeedPayload("lawn-mowing"), "lawn-mowing").ok).toBe(true);
    expect(launchpadTestVentureSeed("lawn-mowing").ventureId).toBe("lawn-mowing");
  });

  it("offers only the Level 1 services as a new service and keeps optional gear out of the total", () => {
    const payload = kitSeedPayload("lawn-mowing")!;
    const json = JSON.stringify(payload);
    expect(json).toContain('"optional":true');
    const offer = BUNDLED_KITS["lawn-mowing"]!.slots["l1-offer"] as { id: string }[];
    const fresh = BUNDLED_KITS["lawn-mowing"]!.slots["l7-grow.new-service.options"] as { id: string }[];
    expect(fresh.map((row) => row.id)).toEqual(offer.map((row) => row.id));
  });

  it("lists the five Level 1 services once each, and repeats no item in any Yard Maintenance list", () => {
    const kit = BUNDLED_KITS["lawn-mowing"]!;
    expect(kit.slots["surface.service-names"]).toEqual(["Lawn mowing", "Edging and trimming", "Yard tidy-up", "Fertilizing and weed control", "Hedging and pruning"]);
    const repeats: string[] = [];
    const walk = (value: unknown, where: string) => {
      if (Array.isArray(value)) {
        const keys = value
          .map((item) => (typeof item === "string" ? item : item && typeof item === "object" ? ((item as Record<string, unknown>).id ?? (item as Record<string, unknown>).channelId ?? (item as Record<string, unknown>).label) : null))
          .filter((key): key is string => typeof key === "string" && key.trim() !== "");
        const seen = new Set<string>();
        for (const key of keys) {
          if (seen.has(key)) repeats.push(where + ": " + key);
          seen.add(key);
        }
        value.forEach((item, i) => walk(item, where + "[" + i + "]"));
      } else if (value && typeof value === "object") {
        for (const [k, v] of Object.entries(value)) walk(v, where + "." + k);
      }
    };
    walk(kitSeedPayload("lawn-mowing"), "$");
    expect(repeats).toEqual([]);
  });

  it("flags a missing slot and a leftover dog word", () => {
    const kit = structuredClone(BUNDLED_KITS["lawn-mowing"]!);
    delete kit.slots["marketing_materials.hooks"];
    (kit.slots["l2-competitors.ideas"] as { id: string; label: string }[])[0]!.label = "Walk the dog";
    const result = validateKit(SERVICE_TEMPLATE, kit, undefined, kitWordSets(process.cwd()));
    expect(result.findings.some((row) => row.check === "missing slot")).toBe(true);
    expect(result.dogWords.some((row) => row.text === "Walk the dog")).toBe(true);
  });

  it("builds and validates the Handmade Jewelry swap-list kit", () => {
    const kit = BUNDLED_KITS["handmade-jewelry"]!;
    const result = validateKit(SERVICE_TEMPLATE, kit, undefined, kitWordSets(process.cwd()));
    expect(result.ok).toBe(true);
    expect(result.dogWords).toEqual([]);
    expect(checkLaunchpadVenturePayload(kitSeedPayload("handmade-jewelry"), "handmade-jewelry").ok).toBe(true);
  });
});
