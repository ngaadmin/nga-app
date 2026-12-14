import { describe, expect, it } from "vitest";
import {
  BETA_ONBOARDING_START_PATH,
  BETA_START_PATH,
  onboardingStartHrefFromHash,
} from "@/lib/beta/start-link";
import { ONBOARDING_START_PATH } from "@/lib/onboarding/guest-session";

describe("onboardingStartHrefFromHash", () => {
  it("points at the onboarding start path", () => {
    expect(BETA_ONBOARDING_START_PATH).toBe(ONBOARDING_START_PATH);
    expect(BETA_START_PATH).toBe("/beta/start");
  });

  it("appends a decoded #email= fragment and the beta marker", () => {
    expect(onboardingStartHrefFromHash("#email=parent%40example.com")).toBe(
      "/onboarding/start?beta=1#email=parent%40example.com",
    );
  });

  it("keeps plus addressing and encodes it for the next hash", () => {
    expect(onboardingStartHrefFromHash("#email=parent+beta@example.com")).toBe(
      "/onboarding/start?beta=1#email=parent%2Bbeta%40example.com",
    );
    expect(onboardingStartHrefFromHash("#email=parent%2Bbeta%40example.com")).toBe(
      "/onboarding/start?beta=1#email=parent%2Bbeta%40example.com",
    );
  });

  it("trims and lowercases before forwarding", () => {
    expect(onboardingStartHrefFromHash("#email=%20Parent%40Example.COM%20")).toBe(
      "/onboarding/start?beta=1#email=parent%40example.com",
    );
  });

  it("forwards email when other hash keys are present", () => {
    expect(onboardingStartHrefFromHash("#utm=x&email=p%40example.com")).toBe(
      "/onboarding/start?beta=1#email=p%40example.com",
    );
  });

  it("links with no hash when #email= is missing or unusable", () => {
    for (const hash of [
      "",
      "#",
      "#welcome",
      "#email",
      "#email=",
      "#email=not-an-email",
      "#email=a%40b.com&email=c%40d.com",
      "#email=%3Cscript%3Ealert(1)%3C%2Fscript%3E%40x.com",
      "#other=parent%40example.com",
    ]) {
      expect(onboardingStartHrefFromHash(hash), hash).toBe("/onboarding/start?beta=1");
    }
  });

  it("never places the email in a query string", () => {
    const href = onboardingStartHrefFromHash("#email=parent%40example.com");
    const url = new URL(href, "https://app.invalid");
    expect(url.searchParams.get("email")).toBeNull();
    expect(url.searchParams.get("beta")).toBe("1");
    expect(url.hash.startsWith("#email=")).toBe(true);
  });
});
