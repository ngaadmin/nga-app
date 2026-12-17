"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { ModalShell } from "@/components/ui/modal-shell";
import { formatMoney } from "@/lib/dashboard/currency/format-money";
import { useCurrency } from "@/lib/dashboard/currency-context";
import { markLinkedChildCashInPaid } from "@/lib/dashboard/linked-child-exchange-rate";
import {
  masteryCohortLabel,
  type MasteryCohort,
} from "@/lib/dashboard/mastery-cohort";
import {
  approveConsentRequestFromParentTab,
  declineConsentRequestFromParentTab,
} from "@/lib/onboarding/approve-consent-request";
import { convertToRegisteredProfile } from "@/lib/onboarding/guest-session";
import { upsertRegisteredAccount } from "@/lib/onboarding/registered-accounts";
import { ParentPinGate } from "@/components/parent/parent-pin-gate";
import { PARENT_HUB_TO_SETTLE_EVENT } from "@/lib/parent/parent-hub-events";
import { TermsConsentCheckbox } from "@/components/legal/terms-consent-checkbox";
import { settleHelpLine } from "@/lib/parent/parent-tab-copy";
import type { ParentTabPinCheck } from "@/lib/parent/parent-tab-pin";
import { openParentHubFromBrowser } from "@/lib/parent/hub-open-client";
import {
  loadParentTabData,
  renewParentTabGatePass,
  type ParentHubLoad,
  type ParentTabChildSummary,
  type ParentTabData,
  type ParentTabOkItem,
} from "@/lib/parent/parent-tab-server";
import type { ParentMessage } from "@/lib/parent/parent-messages-store";
import { markParentMessagesRead } from "@/lib/parent/parent-messages-actions";
import { PARENT_HUB_UNREAD_CHANGED_EVENT } from "@/lib/launchpad/parent-approval/config";
import { cn } from "@/lib/utils/cn";
import { HUB_CHILD_PARAM } from "@/lib/parent/cash-rate-return";
import { HubChildPage } from "@/components/parent/hub-child-page";
import { ParentHubChildCard } from "@/components/parent/parent-hub-child-card";
import {
  LaunchpadApprovalRow,
  LaunchpadApprovalSheet,
} from "@/components/parent/launchpad-approval";
import { loadParentHubChildProgress } from "@/lib/privacy/account-data-server";
import type { LearnerDataView } from "@/lib/privacy/data-controls";

/** Under the 10-minute gate pass, so an open Hub never lapses. */
const PARENT_HUB_RENEW_MS = 4 * 60 * 1000;

const CARD_SHADOW = "shadow-[0_4px_24px_-4px_rgb(3_31_130/0.14)]";

/**
 * Parent Hub (the "Parent" tab). Insights and approvals: each child's
 * progress, account approvals and paying out coins. Asks for the Parent Hub
 * PIN every time it opens: the unlocked
 * state lives only in this component, so leaving the tab (unmount),
 * reloading, or backgrounding the app (visibilitychange / pagehide) locks
 * it again. Nothing here runs when switching into the parent profile.
 */
export function ParentTabScreen({
  parentUserId,
  parentName,
}: {
  parentUserId: string;
  parentName: string;
  /** Linked children. Kept for callers; the one Parent PIN gate has no count copy. */
  childCount?: number;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [gateKey, setGateKey] = useState(0);
  const [pass, setPass] = useState<string | null>(null);
  const [data, setData] = useState<ParentTabData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** A child's progress is open: it has its own back button and title. */
  const [subpageOpen, setSubpageOpen] = useState(false);
  const lockGeneration = useRef(0);

  const lock = useCallback(() => {
    lockGeneration.current += 1;
    setPass(null);
    setData(null);
    setLoadError(null);
    setUnlocked(false);
    setSubpageOpen(false);
    setGateKey((key) => key + 1);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") lock();
    };
    window.addEventListener("pagehide", lock);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      lockGeneration.current += 1;
      window.removeEventListener("pagehide", lock);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [lock]);

  const refresh = useCallback(
    async (gatePass: string) => {
      const generation = lockGeneration.current;
      const result = await loadParentTabData(gatePass);
      if (generation !== lockGeneration.current) return;
      if (!result.ok) {
        if (result.locked) lock();
        else setLoadError(result.error);
        return;
      }
      setLoadError(null);
      setData(result.data);
    },
    [lock],
  );

  /** The server checked the PIN and signed this pass. Memory only. */
  const unlock = useCallback(
    (gatePass: string, result?: ParentTabPinCheck) => {
      setPass(gatePass);
      setUnlocked(true);
      // The Hub's own PIN check returns the Hub data in the same request.
      const hub = result && result.ok ? (result as { hub?: ParentHubLoad }).hub : undefined;
      if (hub?.ok) {
        setLoadError(null);
        setData(hub.data);
        return;
      }
      void refresh(gatePass);
    },
    [refresh],
  );

  /**
   * Gated at entry only: while the Hub stays open, renew the pass (and the
   * data grant) before it runs out, so child pages, Data & privacy, the data
   * file and the leaderboard switch never ask for the PIN again.
   */
  useEffect(() => {
    if (!unlocked || !pass) return;
    const generation = lockGeneration.current;
    const timer = window.setInterval(() => {
      void renewParentTabGatePass(pass).then((result) => {
        if (generation !== lockGeneration.current) return;
        if (result.ok) setPass(result.pass);
      });
    }, PARENT_HUB_RENEW_MS);
    return () => window.clearInterval(timer);
  }, [unlocked, pass]);

  return (
    <div
      data-parent-tab
      data-parent-tab-state={unlocked ? "unlocked" : "locked"}
      className={cn(
        // Full-bleed white page (app screens are always white; color goes
        // on cards and accents only). Cancels the dashboard main padding.
        // shrink-0: the page grows with its content so <main> scrolls it.
        // (A shrinking flex child with its own overflow clipped the bottom
        // and left an empty band above the tab bar.)
        "-mx-4 -mt-6 -mb-[calc(112px+env(safe-area-inset-bottom))] flex flex-1 shrink-0 flex-col bg-white px-3.5 pb-[calc(112px+env(safe-area-inset-bottom))] pt-3.5 sm:-mx-6 md:-mb-8 md:pb-8",
      )}
    >
      <div className="mx-auto flex w-full max-w-md flex-col overflow-x-clip">
        {subpageOpen ? null : (
          <>
            <h1 className="font-heading text-2xl font-extrabold leading-tight text-[#031F82]">
              Parent Hub
            </h1>
            <p className="mt-px font-sans text-[13px] text-[#1E3A5F]">
              Only you can see this. It&apos;s PIN-protected.
            </p>
          </>
        )}

        {unlocked ? (
          pass ? (
            <UnlockedView
              pass={pass}
              data={data}
              loadError={loadError}
              onChanged={() => void refresh(pass)}
              onSubpageChange={setSubpageOpen}
            />
          ) : null
        ) : (
          <ParentPinGate
            key={`${parentUserId}:${gateKey}`}
            parentName={parentName}
            className="mx-0"
            enterBody={`Hi${parentName ? ` ${parentName}` : ""}. Enter your Parent PIN to open the Parent Hub.`}
            onUnlocked={unlock}
            openGate={openParentHubFromBrowser}
          />
        )}
      </div>
    </div>
  );
}


function shortDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}


function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="18"
      height="18"
      aria-hidden
      className={cn(
        "block shrink-0 text-[#031F82] transition-transform",
        open && "rotate-180",
      )}
    >
      <path
        d="M5 7.5 10 12.5 15 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Messages log, collapsed by default. TEST COPY: messages come from
 * parent_messages (for example "Lars picked Dog walking in Launchpad.").
 * Opening the log marks them read and drops the top-bar count. In-app only.
 */
function MessagesLog({ messages }: { messages: readonly ParentMessage[] }) {
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(() => new Set());
  const unreadIds = messages.filter((message) => !message.readAt && !readIds.has(message.id)).map((message) => message.id);
  const unread = unreadIds.length;
  const toggle = () => {
    setOpen((value) => !value);
    if (open || unread === 0) return;
    const ids = unreadIds;
    setReadIds((current) => new Set([...current, ...ids]));
    window.dispatchEvent(new CustomEvent(PARENT_HUB_UNREAD_CHANGED_EVENT, { detail: { pendingDelta: -ids.length } }));
    void markParentMessagesRead(ids).catch(() => {
      // The next Hub load shows them unread again.
    });
  };
  return (
    <section
      data-parent-tab-messages
      data-parent-tab-messages-state={open ? "open" : "closed"}
      className={cn("mt-3 rounded-2xl bg-white px-3.5", CARD_SHADOW)}
    >
      <button
        type="button"
        data-parent-tab-messages-toggle
        aria-expanded={open}
        aria-controls="parent-tab-messages-log"
        onClick={toggle}
        className="flex w-full items-center gap-2 py-[13px] text-left"
      >
        <h2 className="flex-1 font-heading text-[15px] font-bold text-[#031F82]">
          Messages
        </h2>
        <span
          data-parent-tab-messages-unread={unread}
          className={cn(
            "rounded-full px-2 py-0.5 font-sans text-[11.5px] font-semibold",
            unread > 0
              ? "bg-[#E11D48] text-white"
              : "bg-[#EEF3FA] text-[#64748b]",
          )}
        >
          {unread} unread
        </span>
        <ChevronIcon open={open} />
      </button>
      {open ? (
        <div id="parent-tab-messages-log" className="pb-[13px]">
          {messages.length === 0 ? (
            <p className="border-t border-[#eef3fa] pt-2.5 font-sans text-[13px] font-semibold text-[#031F82]">
              No messages yet.
            </p>
          ) : (
            <ul className="border-t border-[#eef3fa] pt-1">
              {messages.map((message) => (
                <li
                  key={message.id}
                  data-parent-tab-message={message.id}
                  data-parent-tab-message-read={message.readAt || readIds.has(message.id) ? "" : undefined}
                  className="border-b border-[#eef3fa] py-2 last:border-b-0"
                >
                  <p className="font-sans text-[13px] font-semibold text-[#031F82]">{message.body}</p>
                  <p className="font-sans text-[11.5px] text-[#64748b]">
                    {new Date(message.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}

function UnlockedView({
  pass,
  data,
  loadError,
  onChanged,
  onSubpageChange,
}: {
  pass: string;
  data: ParentTabData | null;
  loadError: string | null;
  onChanged: () => void;
  onSubpageChange?: (open: boolean) => void;
}) {
  const { currencyCode } = useCurrency();
  const [review, setReview] = useState<Extract<
    ParentTabOkItem,
    { kind: "approval" }
  > | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  /** Approve/decline tapped: the PIN is asked again for this one action. */
  const [decision, setDecision] = useState<"approve" | "decline" | null>(null);
  /** Parent ticks the Terms box before approving a child in the app. */
  const [reviewTermsAccepted, setReviewTermsAccepted] = useState(false);
  /** Launchpad approval sheet: a learner is at the parent approval stop. */
  const [launchpadReview, setLaunchpadReview] = useState<Extract<
    ParentTabOkItem,
    { kind: "launchpad" }
  > | null>(null);
  /**
   * Launchpad answers given here, applied at once so the row clears or turns to
   * "Not now" without waiting for the Hub to reload. The reload then agrees.
   */
  const [launchpadAnswered, setLaunchpadAnswered] = useState<Record<string, "approved" | "declined">>({});
  /** To settle: the parent confirms they paid this amount outside the app. */
  const [settle, setSettle] = useState<Extract<
    ParentTabOkItem,
    { kind: "owed" }
  > | null>(null);
  const [settleBusy, setSettleBusy] = useState(false);
  const [settleError, setSettleError] = useState<string | null>(null);
  /** A child's progress, opened from their card. */
  const [progress, setProgress] = useState<
    | { state: "loading"; username: string }
    | { state: "ready"; view: LearnerDataView; cohort: MasteryCohort | null }
    | { state: "error"; username: string; error: string }
    | null
  >(null);
  const hasData = data !== null;
  const subpageOpen = progress !== null;

  useEffect(() => {
    onSubpageChange?.(subpageOpen);
  }, [onSubpageChange, subpageOpen]);

  /**
   * Coins tap from the header lands on #to-settle once the Hub loads: scroll
   * there and briefly highlight it, so it reads as the answer to the tap even
   * when the page is too short to scroll. A tap while already here does too.
   */
  const [settleFlash, setSettleFlash] = useState(false);
  useEffect(() => {
    if (!hasData || typeof window === "undefined") return;
    let timer: number | undefined;
    const focusSettle = () => {
      const target = document.getElementById("to-settle");
      if (!target) return;
      target.scrollIntoView({ block: "start", behavior: "smooth" });
      setSettleFlash(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setSettleFlash(false), 1800);
    };
    if (window.location.hash === "#to-settle") focusSettle();
    window.addEventListener(PARENT_HUB_TO_SETTLE_EVENT, focusSettle);
    return () => {
      window.removeEventListener(PARENT_HUB_TO_SETTLE_EVENT, focusSettle);
      window.clearTimeout(timer);
    };
  }, [hasData]);

  const openProgress = useCallback(
    async (child: ParentTabChildSummary) => {
      setProgress({ state: "loading", username: child.username });
      const result = await loadParentHubChildProgress(pass, child.userId);
      if (!result.ok) {
        setProgress({
          state: "error",
          username: child.username,
          error: result.error,
        });
        return;
      }
      setProgress({ state: "ready", view: result.view, cohort: child.cohort });
    },
    [pass],
  );

  /**
   * Back from "Set cash rate" (Settings) with ?child=<id>: reopen that
   * child's page once the Hub has loaded, then drop the param.
   */
  const reopenedChild = useRef(false);
  useEffect(() => {
    if (!data || reopenedChild.current || typeof window === "undefined") return;
    reopenedChild.current = true;
    const url = new URL(window.location.href);
    const childId = url.searchParams.get(HUB_CHILD_PARAM);
    if (!childId) return;
    url.searchParams.delete(HUB_CHILD_PARAM);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    const child = data.children.find(
      (entry) => entry.userId === childId && entry.status === "active",
    );
    if (child) void openProgress(child);
  }, [data, openProgress]);

  if (loadError) {
    return (
      <p className="mx-1 mt-4 rounded-2xl bg-[#FEF3F2] px-4 py-3 font-sans text-sm text-[#B42318]">
        {loadError}
      </p>
    );
  }
  if (!data) {
    return (
      <p className="mx-1 mt-4 font-sans text-sm text-[#1E3A5F]" role="status">
        Loading…
      </p>
    );
  }

  if (progress) {
    if (progress.state === "ready") {
      return (
        <div data-parent-hub-progress className="-mx-1 mt-2">
          <HubChildPage
            key={progress.view.userId}
            initialView={progress.view}
            cohort={progress.cohort ?? null}
            onBack={() => setProgress(null)}
            onDeleted={() => {
              setProgress(null);
              onChanged();
            }}
          />
        </div>
      );
    }
    return (
      <div data-parent-hub-progress className="mt-3">
        <button
          type="button"
          data-learner-data-back
          onClick={() => setProgress(null)}
          className="font-heading text-sm font-bold text-[#0CC1E0]"
        >
          ← Back to Parent Hub
        </button>
        <p
          className="mt-3 font-sans text-sm text-[#1E3A5F]"
          role={progress.state === "error" ? "alert" : "status"}
        >
          {progress.state === "error"
            ? progress.error
            : `Loading ${progress.username}'s progress…`}
        </p>
      </div>
    );
  }

  async function decide(approve: boolean, actionPass: string) {
    if (!review || busy) return;
    setBusy(true);
    setReviewError(null);
    try {
      if (!approve) {
        const declined = await declineConsentRequestFromParentTab(
          review.requestId,
          actionPass,
        );
        if (!declined.success) {
          setReviewError(declined.error);
          return;
        }
      } else {
        const result = await approveConsentRequestFromParentTab(
          review.requestId,
          actionPass,
          { termsAccepted: reviewTermsAccepted },
        );
        if (!result.success) {
          setReviewError(result.error);
          return;
        }
        const now = new Date().toISOString();
        upsertRegisteredAccount({
          ...convertToRegisteredProfile({
            username: result.childUsername,
            curriculumCohort:
              result.childCohort ??
              review.childCohort ??
              (result.kind === "vpc" ? "explorer" : "pathfinder"),
            accountRole: "child",
            parentEmail: result.parentEmail,
            accountStatus: "ACTIVE",
            consentApprovedAt: now,
            supabaseUserId: result.childId,
          }),
          createdAt: now,
        });
      }
      setReview(null);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function markPaid() {
    if (!settle || settleBusy) return;
    setSettleBusy(true);
    setSettleError(null);
    try {
      const result = await markLinkedChildCashInPaid({
        childId: settle.childUserId,
      });
      if (!result.ok) {
        setSettleError(result.error || "Could not mark that as paid. Try again.");
        return;
      }
      setSettle(null);
      onChanged();
    } finally {
      setSettleBusy(false);
    }
  }

  const needsOk = data.needsOk.flatMap((item): ParentTabOkItem[] => {
    if (item.kind !== "launchpad") return [item];
    const answered = launchpadAnswered[`${item.learnerId}:${item.ventureId}`];
    if (answered === "approved") return [];
    return [answered === "declined" ? { ...item, status: "declined" } : item];
  });

  /** A "not now" answer stays listed so it can be changed, but is not a to-do. */
  const todoCount = needsOk.filter(
    (item) => !(item.kind === "launchpad" && item.status === "declined"),
  ).length;

  return (
    <div data-parent-tab-content>
      <div
        data-parent-tab-children
        className="mt-3 flex flex-col gap-2.5"
        role="group"
        aria-label="Your children"
      >
        {data.children.map((child) => {
          if (child.status === "active") {
            return (
              <ParentHubChildCard
                key={child.userId}
                child={child}
                onOpen={() => void openProgress(child)}
              />
            );
          }
          // Waiting for consent: never opens progress. With an open request
          // the card opens that approval (same sheet as Review).
          const approval = needsOk.find(
            (item): item is Extract<ParentTabOkItem, { kind: "approval" }> =>
              item.kind === "approval" && item.requestId === child.requestId,
          );
          return (
            <ParentHubChildCard
              key={child.userId}
              child={child}
              onReview={
                approval
                  ? () => {
                      setReviewError(null);
                      setReviewTermsAccepted(false);
                      setReview(approval);
                    }
                  : undefined
              }
            />
          );
        })}
      </div>

      <section
        id="to-settle"
        data-parent-tab-needs-ok
        data-to-settle-highlight={settleFlash ? "" : undefined}
        className={cn(
          "scroll-mt-4 transition-[box-shadow,background-color] duration-500",
          settleFlash && "!bg-[#FFEBC2] ring-4 ring-[#FFA503]/45",
          "mt-3 rounded-2xl border-2 border-[#FFA503] bg-[#FFF8EA] px-3.5 pb-1 pt-[13px]",
          CARD_SHADOW,
        )}
      >
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-heading text-[15px] font-bold text-[#031F82]">
            Needs your OK
          </h2>
          <small className="font-sans text-[11.5px] font-semibold text-[#8A5300]">
            {todoCount === 0 ? "All done" : `${todoCount} to do`}
          </small>
        </div>
        {needsOk.length === 0 ? (
          <p className="pb-2.5 pt-1 font-sans text-[12.5px] text-[#1E3A5F]">
            Nothing needs your OK right now.
          </p>
        ) : (
          needsOk.map((item, index) =>
            item.kind === "launchpad" ? (
              <LaunchpadApprovalRow
                key={`launchpad-${item.learnerId}-${item.ventureId}`}
                item={item}
                first={index === 0}
                onReview={() => setLaunchpadReview(item)}
              />
            ) : (
            <div
              key={
                item.kind === "approval"
                  ? item.requestId
                  : `owed-${item.childUserId}`
              }
              data-parent-tab-ok-row={item.kind}
              className={cn(
                "flex items-center gap-2.5 py-2.5",
                index > 0 && "border-t border-[#F6DFA8]",
              )}
            >
              <div className="min-w-0 flex-1 font-sans text-[13.5px] font-bold leading-tight text-[#031F82]">
                <em className="mb-0.5 block font-sans text-[10.5px] font-semibold uppercase not-italic tracking-[0.3px] text-[#8A5300]">
                  {item.kind === "approval" ? "Account approval" : "To settle"}
                </em>
                {item.kind === "approval" ? (
                  <>
                    {item.childUsername} is waiting for approval
                    {shortDate(item.expiresAt) ? (
                      <span className="mt-0.5 block font-sans text-[11.5px] font-medium text-[#1E3A5F]">
                        Request expires on {shortDate(item.expiresAt)}.
                      </span>
                    ) : null}
                  </>
                ) : (
                  <>
                    Owed to {item.childUsername}{" "}
                    <span className="font-heading text-base font-extrabold">
                      {formatMoney(item.owedCents / 100, currencyCode)}
                    </span>
                    <span
                      data-parent-tab-settle-help
                      className="mt-0.5 block font-sans text-[11.5px] font-medium text-[#1E3A5F]"
                    >
                      {settleHelpLine(item.cashIns)}
                    </span>
                  </>
                )}
              </div>
              {item.kind === "approval" ? (
                <button
                  type="button"
                  data-parent-tab-review
                  data-parent-ok-pill
                  onClick={() => {
                    setReviewError(null);
                    setReviewTermsAccepted(false);
                    setReview(item);
                  }}
                  className="parent-ok-pill"
                >
                  Review
                </button>
              ) : (
                <button
                  type="button"
                  data-parent-tab-mark-paid
                  data-parent-ok-pill
                  onClick={() => {
                    setSettleError(null);
                    setSettle(item);
                  }}
                  className="parent-ok-pill"
                >
                  Mark as paid
                </button>
              )}
            </div>
            ),
          )
        )}
      </section>

      {data.messages.length > 0 ? (
        <MessagesLog messages={data.messages} />
      ) : null}

      <LaunchpadApprovalSheet
        item={launchpadReview}
        onClose={() => setLaunchpadReview(null)}
        onDecided={(status) => {
          if (launchpadReview) {
            const key = `${launchpadReview.learnerId}:${launchpadReview.ventureId}`;
            setLaunchpadAnswered((current) => ({ ...current, [key]: status }));
          }
          setLaunchpadReview(null);
          onChanged();
        }}
      />

      <ModalShell
        isOpen={Boolean(settle)}
        onClose={() => {
          if (settleBusy) return;
          setSettle(null);
        }}
        layer="toast"
        liftAboveBottomNav
        labelledBy="parent-tab-settle-title"
        backdropClassName="bg-[#031F82]/55"
        panelClassName="max-h-full overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-md"
      >
        {settle ? (
          <div data-parent-tab-settle-sheet>
            <h2
              id="parent-tab-settle-title"
              className="font-heading text-lg font-extrabold text-[#031F82]"
            >
              Did you pay {settle.childUsername}{" "}
              {formatMoney(settle.owedCents / 100, currencyCode)}?
            </h2>
            <p className="mt-2 font-sans text-sm leading-relaxed text-[#1E3A5F]">
              The app doesn&apos;t move money. Pay {settle.childUsername}{" "}
              yourself, then mark it as paid here. The amount owed goes back
              to zero.
            </p>
            {settleError ? (
              <p
                role="alert"
                className="mt-2 font-sans text-[12.5px] font-semibold text-[#B42318]"
              >
                {settleError}
              </p>
            ) : null}
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                data-parent-tab-mark-paid-confirm
                disabled={settleBusy}
                onClick={() => void markPaid()}
                className="rounded-full bg-[#FFA503] py-2.5 font-heading text-sm font-bold text-white shadow-[0_3px_0_#C88202] disabled:opacity-50"
              >
                Yes, mark as paid
              </button>
              <button
                type="button"
                data-parent-tab-mark-paid-cancel
                disabled={settleBusy}
                onClick={() => setSettle(null)}
                className="py-1 font-sans text-xs font-semibold text-[#1E3A5F] underline underline-offset-2"
              >
                Not yet
              </button>
            </div>
          </div>
        ) : null}
      </ModalShell>

      <ModalShell
        isOpen={Boolean(review)}
        onClose={() => {
          if (busy) return;
          setDecision(null);
          setReview(null);
        }}
        layer="toast"
        liftAboveBottomNav
        labelledBy="parent-tab-review-title"
        backdropClassName="bg-[#031F82]/55"
        panelClassName="max-h-full overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-md"
      >
        {review ? (
          <div data-parent-tab-review-sheet>
            <h2
              id="parent-tab-review-title"
              className="font-heading text-lg font-extrabold text-[#031F82]"
            >
              Approve {review.childUsername}&apos;s account?
            </h2>
            <p className="mt-2 font-sans text-sm leading-relaxed text-[#1E3A5F]">
              {review.childUsername} signed up
              {review.childCohort
                ? ` on the ${masteryCohortLabel(review.childCohort)} track`
                : ""}{" "}
              and is waiting for you. Approving links the profile to your
              account.
            </p>
            {reviewError ? (
              <p
                role="alert"
                className="mt-2 font-sans text-[12.5px] font-semibold text-[#B42318]"
              >
                {reviewError}
              </p>
            ) : null}
            {decision ? (
              <div data-parent-tab-decision-pin={decision}>
                <ParentPinGate
                  parentName=""
                  className="mx-0 mt-3 shadow-none ring-1 ring-[#E3EAF5]"
                  enterBody={
                    decision === "approve"
                      ? `Enter your Parent PIN to approve ${review.childUsername}.`
                      : `Enter your Parent PIN to decline ${review.childUsername}.`
                  }
                  onUnlocked={async (actionPass) => {
                    const approve = decision === "approve";
                    setDecision(null);
                    await decide(approve, actionPass);
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDecision(null)}
                  className="mt-2 block w-full py-1 font-sans text-xs font-semibold text-[#1E3A5F] underline underline-offset-2"
                >
                  Back
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2">
                <TermsConsentCheckbox
                  id="parent-tab-approve-terms-consent"
                  className="mb-1"
                  checked={reviewTermsAccepted}
                  onChange={setReviewTermsAccepted}
                  disabled={busy}
                />
                <button
                  type="button"
                  data-parent-tab-approve
                  disabled={busy || !reviewTermsAccepted}
                  onClick={() => {
                    if (!reviewTermsAccepted) return;
                    setReviewError(null);
                    setDecision("approve");
                  }}
                  className="rounded-full bg-[#FFA503] py-2.5 font-heading text-sm font-bold text-white shadow-[0_3px_0_#C88202] disabled:opacity-50"
                >
                  Approve
                </button>
                <button
                  type="button"
                  data-parent-tab-decline
                  disabled={busy}
                  onClick={() => {
                    setReviewError(null);
                    setDecision("decline");
                  }}
                  className="rounded-full border-2 border-[#C9D6EA] py-2 font-heading text-sm font-bold text-[#031F82] disabled:opacity-50"
                >
                  Decline
                </button>
                <button
                  type="button"
                  data-parent-tab-review-cancel
                  disabled={busy}
                  onClick={() => setReview(null)}
                  className="py-1 font-sans text-xs font-semibold text-[#1E3A5F] underline underline-offset-2"
                >
                  Not now
                </button>
              </div>
            )}
          </div>
        ) : null}
      </ModalShell>
    </div>
  );
}
