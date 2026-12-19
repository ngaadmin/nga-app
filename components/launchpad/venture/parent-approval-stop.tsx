"use client";

import { copyMatrix } from "@/constants/copyMatrix";
import { ParentEmailReach } from "@/components/parent-email/parent-email-reach";
import { BTN_PRIMARY, Heading, SubLine } from "@/components/launchpad/venture-test/venture-test-ui";
import type { ParentEmailReachSnapshot } from "@/lib/parent-email/actions";

export type ParentApprovalStopState =
  | "checking"
  | "pending"
  | "declined"
  | "error"
  | "need-email"
  | "invited";

/**
 * The Launchpad parent approval stop. Shown in place of the bronze "Tell people
 * about it" for a learner whose parent has not said yes. Every word comes from
 * copyMatrix.launchpadParentApproval.learner. There is no learner button to
 * ask again: the parent changes the answer in the Parent Hub.
 */
export function ParentApprovalStop({
  state,
  onBack,
  onRetry,
  onInvited,
  previewReach,
}: {
  state: ParentApprovalStopState;
  onBack: () => void;
  onRetry: () => void;
  onInvited?: () => void;
  previewReach?: ParentEmailReachSnapshot;
}) {
  const copy = copyMatrix.launchpadParentApproval.learner;
  const body =
    state === "checking"
      ? copy.checking
      : state === "error"
        ? copy.errorBody
        : state === "need-email"
          ? copy.needEmailBody
          : state === "invited"
            ? copy.inviteWaitingBody
            : state === "declined"
              ? copy.notNowBody
              : copy.waitingBody;
  const title = state === "need-email" ? copy.needEmailTitle : copy.title;
  return (
    <section
      className="flex flex-1 flex-col bg-white"
      data-launchpad-parent-approval-stop={state}
      aria-live="polite"
    >
      <div className="flex flex-1 flex-col justify-center pb-10">
        <Heading>{title}</Heading>
        {state === "pending" || state === "invited" ? (
          <p
            data-launchpad-parent-approval-chip
            className="mx-5 mb-2 mt-2 inline-flex w-fit rounded-full bg-[#FFF3D6] px-3 py-1 font-heading text-[13px] font-bold text-[#8A5300]"
          >
            {copy.waitingChip}
          </p>
        ) : null}
        <SubLine className="!leading-[22px] !text-[15px]">{body}</SubLine>
        {state === "pending" || state === "declined" || state === "need-email" || state === "invited" ? (
          <ParentEmailReach
            placement="approval"
            onInvited={onInvited}
            previewSnapshot={previewReach}
          />
        ) : null}
        <div className="mt-6 flex flex-col items-center gap-3">
          {state === "error" ? (
            <button type="button" className={BTN_PRIMARY} onClick={onRetry}>
              {copy.retry}
            </button>
          ) : null}
          {state !== "checking" ? (
            <button
              type="button"
              className={BTN_PRIMARY}
              data-launchpad-parent-approval-back
              onClick={onBack}
            >
              {copy.back}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
