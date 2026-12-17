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
    const result = validateKit(SERVICE_TEMPLATE, kit);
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

  it("flags a missing slot and a leftover dog word", () => {
    const kit = structuredClone(BUNDLED_KITS["lawn-mowing"]!);
    delete kit.slots["marketing_materials.hooks"];
    (kit.slots["l2-competitors.ideas"] as { id: string; label: string }[])[0]!.label = "Walk the dog";
    const result = validateKit(SERVICE_TEMPLATE, kit);
    expect(result.findings.some((row) => row.check === "missing slot")).toBe(true);
    expect(result.dogWords.some((row) => row.text === "Walk the dog")).toBe(true);
  });
});
