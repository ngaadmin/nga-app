import { describe, expect, it } from "vitest";
import { copyMatrix } from "@/constants/copyMatrix";

const CATH_LEVEL4_COPY =
  "Your account needs verification by an adult. We've sent them an email to approve. If they haven't received it, you can request a new email to be sent to them here.";

describe("Level 4 parent check in copy", () => {
  it("uses Cath's verification wording and never mentions a parent password", () => {
    expect(copyMatrix.launchpadParentApproval.learner.waitingBody).toBe(CATH_LEVEL4_COPY);
    expect(copyMatrix.launchpadParentApproval.learner.inviteWaitingBody).toBe(
      CATH_LEVEL4_COPY,
    );
    expect(copyMatrix.parentEmailReach.approvalHint).toBe(CATH_LEVEL4_COPY);
    expect(copyMatrix.parentEmailReach.approvalHint).not.toMatch(/password/i);
    expect(copyMatrix.launchpadParentApproval.learner.waitingBody).not.toMatch(
      /[-\u2013\u2014]/,
    );
    expect(copyMatrix.launchpadParentApproval.learner.back).toBe("Go back");
  });
});
