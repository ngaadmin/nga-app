import { describe, expect, it } from "vitest";
import { parseSurveyBody } from "@/lib/feedback/survey-rules";

const complete = {
  returnLikelihood: "very_likely",
  academy: "great",
  launchpad: "okay",
  vault: "didnt_try",
  praiseConsent: true,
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

  it("requires a boolean praise answer and accepts No", () => {
    expect(parseSurveyBody({ ...complete, praiseConsent: undefined }).ok).toBe(false);
    expect(parseSurveyBody({ ...complete, praiseConsent: "no" }).ok).toBe(false);
    expect(parseSurveyBody({ ...complete, praiseConsent: null }).ok).toBe(false);
    const no = parseSurveyBody({ ...complete, praiseConsent: false });
    expect(no.ok).toBe(true);
    if (!no.ok) return;
    expect(no.value.praiseConsent).toBe(false);
    const yes = parseSurveyBody(complete);
    expect(yes.ok).toBe(true);
    if (!yes.ok) return;
    expect(yes.value.praiseConsent).toBe(true);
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
