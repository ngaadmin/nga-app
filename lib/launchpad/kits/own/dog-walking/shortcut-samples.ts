/**
 * TEST-ONLY. Dog walking's sample answers for the preview shortcuts (the
 * Paws & Paths workbook). Another kit's samples are built from its payload.
 */
export const REFERENCE_SHORTCUT_SAMPLES = {
  mainServiceId: "dog-walking",
  secondServiceId: "grooming",
  offering: (id: string) => ({
    serviceId: id,
    packages: id === "grooming" ? ["bath"] : id === "dog-training" ? ["basic-manners-session"] : ["30-minute-walk"],
    packagesExtra: id === "dog-walking" ? "Puppy visits" : undefined,
    addons: id === "dog-walking" ? ["photo-updates"] : [],
    addonsExtra: id === "dog-walking" ? "Rain coat" : undefined,
  }),
  customerInterests: ["30-minute-walk", "photo-updates", "after-school"],
  competitor: {
    kind: "competitor" as const,
    version: 1 as const,
    walkersChecked: 3,
    jobComparedId: "dog-walking",
    priceLow: 12,
    priceHigh: 20,
    addons: ["photo-of-the-dog-after-every-walk", "solo-walk-one-dog-only"],
    doDifferently: "walk-one-dog-at-a-time",
    addonsExtra: "Water bowl",
    doDifferentlyExtra: "Send a photo after every walk",
  },
  polishSuggestion: "Send a text when you are on your way, so the dog is ready.",
  text: {
    "l2-sell.serviceDescription": "30-minute neighborhood walks for small and medium dogs, with a photo after each walk",
    "l2-demand.specificInterest": "after-school walks on weekdays",
  } as Record<string, string>,
};
