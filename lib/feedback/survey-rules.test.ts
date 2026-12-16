import { describe, expect, it } from "vitest";
import { parseSurveyBody } from "@/lib/feedback/survey-rules";

const complete = {
  returnLikelihood: "very_likely",
  academy: "great",
  launchpad: "okay",
  vault: "didnt_try",
  quoteConsent: true,
};

describe("parseSurveyBody", () => {
  it("requires the return answer and each area", () => {
    expect(parseSurveyBody({ academy: "great" }).ok).toBe(false);
    expect(parseSurveyBody({ ...complete, vault: "nope" }).ok).toBe(false);
    expect(parseSurveyBody(complete).ok).toBe(true);
  });

  it("keeps a follow up only for an unlikely return or a needs work area", () => {
    const kept = parseSurveyBody({
      ...complete,
      returnLikelihood: "very_unlikely",
      returnFollowUp: " Too hard ",
      academy: "needs_work",
      academyFollowUp: " The map ",
      launchpadFollowUp: "should drop",
    });
    expect(kept.ok).toBe(true);
    if (!kept.ok) return;
    expect(kept.value.returnFollowUp).toBe("Too hard");
    expect(kept.value.academyFollowUp).toBe("The map");
    expect(kept.value.launchpadFollowUp).toBeNull();
  });

  it("requires a boolean quote answer and accepts No", () => {
    expect(parseSurveyBody({ ...complete, quoteConsent: undefined }).ok).toBe(false);
    expect(parseSurveyBody({ ...complete, quoteConsent: "no" }).ok).toBe(false);
    expect(parseSurveyBody({ ...complete, quoteConsent: null }).ok).toBe(false);
    const no = parseSurveyBody({ ...complete, quoteConsent: false });
    expect(no.ok).toBe(true);
    if (!no.ok) return;
    expect(no.value.quoteConsent).toBe(false);
    const yes = parseSurveyBody(complete);
    expect(yes.ok).toBe(true);
    if (!yes.ok) return;
    expect(yes.value.quoteConsent).toBe(true);
  });

  it("accepts the previous field name and prefers quoteConsent when both are sent", () => {
    const legacy = parseSurveyBody({
      returnLikelihood: "very_likely",
      academy: "great",
      launchpad: "okay",
      vault: "didnt_try",
      praiseConsent: false,
    });
    expect(legacy.ok).toBe(true);
    if (!legacy.ok) return;
    expect(legacy.value.quoteConsent).toBe(false);

    const preferred = parseSurveyBody({ ...complete, quoteConsent: false, praiseConsent: true });
    expect(preferred.ok).toBe(true);
    if (!preferred.ok) return;
    expect(preferred.value.quoteConsent).toBe(false);

    expect(
      parseSurveyBody({
        returnLikelihood: "very_likely",
        academy: "great",
        launchpad: "okay",
        vault: "didnt_try",
        praiseConsent: "no",
      }).ok,
    ).toBe(false);
    expect(
      parseSurveyBody({
        returnLikelihood: "very_likely",
        academy: "great",
        launchpad: "okay",
        vault: "didnt_try",
        quoteConsent: "yes",
        praiseConsent: true,
      }).ok,
    ).toBe(false);
  });

  it("drops a follow up when the choice does not ask for one", () => {
    const parsed = parseSurveyBody({
      ...complete,
      returnFollowUp: "ignore me",
      academyFollowUp: "ignore me too",
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.returnFollowUp).toBeNull();
    expect(parsed.value.academyFollowUp).toBeNull();
  });
});
