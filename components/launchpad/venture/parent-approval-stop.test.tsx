// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { copyMatrix } from "@/constants/copyMatrix";
import { ParentApprovalStop } from "@/components/launchpad/venture/parent-approval-stop";

afterEach(cleanup);

const copy = copyMatrix.launchpadParentApproval.learner;

function renderStop(state: Parameters<typeof ParentApprovalStop>[0]["state"]) {
  return render(<ParentApprovalStop state={state} onBack={vi.fn()} onRetry={vi.fn()} />);
}

describe("ParentApprovalStop", () => {
  it("waits for a parent and shows the chip and a way back", () => {
    renderStop("pending");
    expect(screen.getByText(copy.title)).toBeTruthy();
    expect(screen.getByText(copy.waitingBody)).toBeTruthy();
    expect(copy.waitingBody).toBe(
      "Your account needs verification by an adult. We've sent them an email to approve. If they haven't received it, you can request a new email to be sent to them here.",
    );
    expect(document.querySelector('input[name="parentPassword"]')).toBeNull();
    expect(screen.getByText(copy.waitingChip)).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.back })).toBeTruthy();
    expect(screen.queryByRole("button", { name: copy.retry })).toBeNull();
  });

  it("tells the learner when the parent said not now, with no ask again button", () => {
    renderStop("declined");
    expect(screen.getByText(copy.notNowBody)).toBeTruthy();
    expect(screen.queryByText(copy.waitingChip)).toBeNull();
    expect(screen.queryByRole("button", { name: /ask/i })).toBeNull();
  });

  it("offers a retry when the check fails, never the task", () => {
    renderStop("error");
    expect(screen.getByText(copy.errorBody)).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.retry })).toBeTruthy();
  });

  it("shows the sent line after the parent email goes out, not the ask line", () => {
    renderStop("invited");
    expect(screen.getByText(copy.inviteWaitingBody)).toBeTruthy();
    expect(copy.inviteWaitingBody).toBe(copy.waitingBody);
    expect(document.querySelector('input[name="parentPassword"]')).toBeNull();
    expect(screen.queryByText(copy.needEmailTitle)).toBeNull();
    expect(screen.queryByText(copy.needEmailBody)).toBeNull();
    expect(screen.getByText(copy.waitingBody)).toBeTruthy();
    expect(screen.getByText(copy.waitingChip)).toBeTruthy();
  });

  it("shows no buttons while checking", () => {
    renderStop("checking");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
