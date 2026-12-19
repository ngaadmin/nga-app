/**
 * TEST COPY: unit tests run as the reference kit (dog walking) unless a test
 * activates another payload. Production code never falls back to it.
 */
import { beforeEach } from "vitest";
import { activateVentureLabels } from "@/lib/launchpad/content/venture-labels";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";

const reference = launchpadTestVentureSeed();
beforeEach(() => {
  activateVentureLabels(reference);
});
