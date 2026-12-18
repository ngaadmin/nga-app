/**
 * TEST COPY (cursor/launchpad-payload-test-yard). Bundled kits: the shared
 * service template filled from a kit file. The seed source uses this for any
 * venture with a kit (Yard Maintenance, venture id lawn-mowing). Dog walking
 * keeps its code-built payload, which the template reproduces exactly.
 */
import serviceTemplateJson from "@/content/launchpad/kits/service-template.json";
import lawnMowingKitJson from "@/content/launchpad/kits/lawn-mowing.kit.json";
import handmadeJewelryKitJson from "@/content/launchpad/kits/handmade-jewelry.kit.json";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import type { LaunchpadVenturePayload } from "@/lib/launchpad/content/types";

export const SERVICE_TEMPLATE = serviceTemplateJson as unknown as ServiceTemplate;

export const BUNDLED_KITS: Readonly<Record<string, LaunchpadKit>> = Object.fromEntries(
  [lawnMowingKitJson as unknown as LaunchpadKit, handmadeJewelryKitJson as unknown as LaunchpadKit].map((kit) => [kit.ventureId, kit]),
);

const built = new Map<string, LaunchpadVenturePayload>();

/** The kit's payload, or null when the venture has no bundled kit. */
export function kitSeedPayload(ventureId: string): LaunchpadVenturePayload | null {
  const kit = BUNDLED_KITS[ventureId];
  if (!kit) return null;
  let payload = built.get(ventureId);
  if (!payload) {
    payload = fillServiceTemplate(SERVICE_TEMPLATE, kit).payload;
    built.set(ventureId, payload);
  }
  return payload;
}
