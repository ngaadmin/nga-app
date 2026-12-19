"use client";

import { REFERENCE_KIT_ID, isLegacyPayload } from "@/lib/launchpad/kits/registry";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { LaunchpadFloor, LaunchpadTask } from "@/lib/launchpad/content/types";
import type { LaunchpadVentureView } from "@/lib/launchpad/content/venture-view";
import {
  advanceAfterTask,
  applyVentureTestShortcut,
  bronzeStates,
  pricingBronzeStates,
  buildingCta,
  completeTask,
  currentLevel,
  bronzeHasOpenTask,
  deferTask,
  draftPageOf,
  isTaskOpen,
  openTasks,
  openTasksInSilver,
  restoreTaskDraft,
  bronzeEntryTaskIndex,
  floorState,
  isBuildingDone,
  isFloorDone,
  isSilverDone,
  lockedDoorsNote,
  setProgressAnswer,
  silverStates,
  type VentureTestProgress,
  type VentureTestShortcut,
} from "@/lib/launchpad/venture-test/venture-test-progress";
import { resolveContinueResume, resumeCursorsEqual } from "@/lib/launchpad/venture-test/continue-resume";
import {
  clearVentureTestProgress,
  hasSeenVentureTestOnboarding,
  loadVentureTestProgress,
  markVentureTestOnboardingSeen,
  saveVentureTestProgress,
  type VentureTestStorageScope,
} from "@/lib/launchpad/venture-test/venture-test-storage";
import { copyMatrix } from "@/constants/copyMatrix";
import { GUEST_LAUNCHPAD_LAST_FREE_LEVEL, guestLaunchpadNeedsAccount } from "@/lib/launchpad/guest-gate";
import { VentureTestShell } from "@/components/launchpad/venture-test/venture-test-shell";
import { VentureBuilding, type BuildingFloorView } from "@/components/launchpad/venture-test/venture-building";
import { GuestExplorePrompt } from "@/components/launchpad/venture-test/guest-explore-prompt";
import { VentureOnboarding } from "@/components/launchpad/venture-test/venture-onboarding";
import { FloorTemplate } from "@/components/launchpad/venture/floor-templates";
import { BronzeDoors } from "@/components/launchpad/venture/bronze-doors";
import { TaskWorkbook } from "@/components/launchpad/venture/task-workbook";
import { VentureUnavailable } from "@/components/launchpad/venture/venture-unavailable";
import { VentureLift } from "@/components/launchpad/venture-test/venture-lift";
import { BuildCompleteScreen } from "@/components/launchpad/venture-test/build-complete-screen";
import { LaunchpadHome, type InProgressVenture } from "@/components/launchpad/venture-test/launchpad-home";
import { Handbook, HandbookButton } from "@/components/launchpad/venture/handbook/handbook";
import { handbookBusinessName, hasHandbook, workbookLandingLevel, WORKBOOK_FLOOR_LABEL, withShortcutSampleAnswers } from "@/lib/launchpad/venture-test/handbook";
import { LAUNCHPAD_CATEGORIES, liveVentureIds } from "@/lib/launchpad/venture-test/launchpad-home-data";
import { BackCrumb, BTN_PRIMARY, Heading } from "@/components/launchpad/venture-test/venture-test-ui";
import { isIdentityPicker } from "@/lib/launchpad/content/identity-content";
import { isPageAnswered, isTaskAnswered, pageDefaultAnswer, taskPages, type TaskPage } from "@/lib/launchpad/content/task-pages";
import { LaunchpadAnswersProvider } from "@/components/launchpad/venture/identity/answers-context";
import { fieldsOf } from "@/lib/launchpad/content/answers";
import { findKnowYourCost, type CostEditorStep } from "@/lib/launchpad/content/know-your-cost/logic";
import { KnowYourCostFlow } from "@/components/launchpad/venture/screens/know-your-cost-flow";
import { SetPriceFlow } from "@/components/launchpad/venture/screens/set-price-flow";
import { JobsCoverFlow } from "@/components/launchpad/venture/screens/jobs-cover-flow";
import { CompetitorFlow, CustomerCheckFlow, OfferLoopFlow } from "@/components/launchpad/venture/screens/module2-flows";
import { ProductSellUpgradeFlow, ProductVisionFlow } from "@/components/launchpad/venture/screens/product-offer-flows";
import { FundingFlow } from "@/components/launchpad/venture/screens/funding-flow";
import { GettingReadyFlow } from "@/components/launchpad/venture/screens/getting-ready-flow";
import { SalesFlow } from "@/components/launchpad/venture/screens/sales-flow";
import { DeliveryFlow } from "@/components/launchpad/venture/screens/delivery-flow";
import { ProductSalesFlow } from "@/components/launchpad/venture/screens/product-sales-flow";
import { PictureFlow } from "@/components/launchpad/venture/screens/picture-flow";
import { LevelUpFlow } from "@/components/launchpad/venture/screens/level-up-flow";
import { SurfaceCopyProvider } from "@/components/launchpad/venture/surface-copy";
import { activateVentureLabels } from "@/lib/launchpad/content/venture-labels";
import { surfaceCopyFrom } from "@/lib/launchpad/content/surface-copy";
import type { LevelCohort } from "@/lib/launchpad/content/level-up/model";
import { readGuestAccessSession } from "@/lib/onboarding/guest-session";
import { primeStoryAudioFromGesture } from "@/lib/academy/lessons/story-audio/playback";
import { identityAnswerOf } from "@/lib/launchpad/content/answers";
import { IDENTITY_ANSWER_KEY } from "@/lib/launchpad/content/seed/identity-silver";
import { hydrateLaunchpadLearnerProgress, noteAnswerStamps, scheduleLaunchpadLearnerSave } from "@/lib/launchpad/learner-db/save";
import { recordUsageEvent } from "@/lib/usage/record-usage-event";
import { LAYER_CLASS } from "@/lib/ui/layers";
import { useSetLaunchpadFrame } from "@/components/dashboard/launchpad-frame";
import { ParentApprovalStop, type ParentApprovalStopState } from "@/components/launchpad/venture/parent-approval-stop";
import { PARENT_APPROVAL_GATED_BRONZE_ID } from "@/lib/launchpad/parent-approval/config";
import { loadLaunchpadApprovalGate, requestLaunchpadParentApproval } from "@/lib/launchpad/parent-approval/server";


type NarratedScreen = {
  type: string;
  audio?: { src?: string };
  weekAudio?: { src?: string };
  pages?: readonly unknown[];
};

/** True when this screen plays an Ara clip as soon as it is showing. */
export function screenHasNarration(screen: NarratedScreen): boolean {
  if (screen.audio?.src || screen.weekAudio?.src) return true;
  if (!screen.pages) return false;
  return screen.pages.some((page) => typeof page === "object" && page !== null && "audio" in page && Boolean((page as { audio?: { src?: string } }).audio?.src));
}

/** A door whose first screen (or a later page) plays narration. The opening tap unlocks sound. */
function bronzeHasVoice(bronze: { tasks: readonly { screens: readonly NarratedScreen[] }[] }): boolean {
  return bronze.tasks.some((task) => task.screens.some((screen) => screenHasNarration(screen)));
}

/** What the forward button is waiting for on a capture page. Words come from the payload. */
function pageHint(page: TaskPage | undefined, chrome: { pickAtLeastOne: string; makeChoice: string; fillBlanks: string; keepOneReason: string }): string | undefined {
  const screen = page?.screen;
  if (!screen) return undefined;
  if (screen.type === "choice-capture") return screen.mode === "multi" ? chrome.pickAtLeastOne : chrome.makeChoice;
  if (screen.type === "short-text") return chrome.fillBlanks;
  if (screen.type === "rank-order") return chrome.keepOneReason;
  return undefined;
}

/** What the forward button is waiting for on an identity task. */
function identityHint(task: LaunchpadTask | undefined, chrome: { pickShape: string; addName: string; makeChoice: string }): string {
  const pickers = task?.screens.filter(isIdentityPicker) ?? [];
  if (pickers.length > 1 && pickers.every((s) => s.type === "logo-picker")) return chrome.pickShape;
  if (pickers.length > 1 && pickers.every((s) => s.type === "name-picker")) return chrome.addName;
  return chrome.makeChoice;
}

type View =
  | { screen: "home" }
  | { screen: "onboarding" }
  | { screen: "building" }
  /**
   * `workbookCue`: reached by finishing a step (not the level's last), so the
   * corridor shows the workbook icon button; `popIn` only on the first arrival.
   */
  | { screen: "corridor"; level: number; entering: boolean; workbookCue?: { silverId: string; popIn: boolean } }
  | { screen: "doors"; level: number; silverId: string }
  /** `page`: the page inside a paged task (context, then the interaction; goal loops expand). */
  | { screen: "workbook"; level: number; silverId: string; bronzeId: string; index: number; page?: number; costStep?: CostEditorStep }
  | { screen: "lift"; from: number; rooftop?: boolean }
  /** Business-build celebration, once every floor is done. */
  | { screen: "rooftop" };

/** Doors close, the indicator moves, then the next corridor opens. */
const LIFT_MS = 2400;

/** Building view from the content: one window per silver, lit once that silver is done. */
export function buildingFloors(progress: VentureTestProgress, floors: readonly LaunchpadFloor[]): BuildingFloorView[] {
  return floors.map((f) => ({
    level: f.level,
    name: f.name,
    windows: f.silvers.map((s) => ({ silverId: s.id, lit: isSilverDone(progress, s) })),
    state: floorState(progress, floors, f.level),
  }));
}

function bronzeTaskView(floors: readonly LaunchpadFloor[], bronzeId: string): View | null {
  for (const floor of floors)
    for (const silver of floor.silvers)
      for (const bronze of silver.bronzes)
        if (bronze.id === bronzeId) return { screen: "workbook", level: floor.level, silverId: silver.id, bronzeId: bronze.id, index: 0 };
  return null;
}

function floorAt(floors: readonly LaunchpadFloor[], level: number): LaunchpadFloor {
  const floor = floors.find((f) => f.level === level);
  if (!floor) throw new Error(`Unknown venture floor: ${level}`);
  return floor;
}

/** Display name on the landing page tile (for the In Progress card). */
function tileName(ventureId: string): string | null {
  for (const c of LAUNCHPAD_CATEGORIES)
    for (const t of c.tiles) if (t.kind === "idea" && t.ventureId === ventureId) return t.name;
  return null;
}

/** Ventures underway in this browser: intro seen or any task done. */
function loadInProgress(
  ids: string[],
  titles: Record<string, string>,
  ventures: Record<string, LaunchpadVentureView>,
  scope: VentureTestStorageScope = "device",
): InProgressVenture[] {
  return ids.flatMap((id) => {
    const content = ventures[id];
    if (!content?.ok) return [];
    const floors = content.payload.floors;
    const p = loadVentureTestProgress(id, scope);
    if (!hasSeenVentureTestOnboarding(id, scope) && p.completedTaskIds.length === 0) return [];
    const floor = floorAt(floors, currentLevel(p, floors));
    // Progress through the whole business: silvers done out of every silver in the content.
    const silvers = floors.flatMap((f) => f.silvers);
    return [
      {
        ventureId: id,
        name: tileName(id) ?? titles[id] ?? id,
        level: floor.level,
        floorName: floor.name,
        done: silvers.filter((s) => isSilverDone(p, s)).length,
        total: silvers.length,
        hasHandbook: hasHandbook(p, floors),
        openTasks: openTasks(p, floors).map((t) => ({ taskId: t.taskId, title: t.title })),
        complete: p.complete === true,
      },
    ];
  });
}

/**
 * TEST-ONLY Launchpad flow. The landing page is the Business Ideas carousel;
 * tapping a live tile opens that venture. The building intro shows only the
 * first time a venture is opened, then the learner lands on its building.
 * `?venture=<id>` deep-links straight into a venture (test convenience).
 * Floors, plaques, doors, tasks and task screens all come from `ventures`
 * (one loaded content payload per venture, database or bundled seed).
 */
export function VentureFlow({
  initialVentureId: requestedVentureId,
  ventureTitles,
  ventures,
  reset: resetRequested,
  shortcut: shortcutRequested = null,
  iconSetOverride: iconSetRequested = null,
  cohort: cohortRequested = null,
  openTemplates: openTemplatesRequested = false,
  openSheet: openSheetRequested = null,
  openWorkbookLevel: openWorkbookLevelRequested = null,
  openBronze: openBronzeRequested = null,
  openSilverWorkbook: openSilverWorkbookRequested = null,
  live = false,
  guest: guestRequested = false,
  levelCap = null,
  parentExplore: parentExploreRequested = false,
}: {
  initialVentureId: string | null;
  ventureTitles: Record<string, string>;
  ventures: Record<string, LaunchpadVentureView>;
  reset: boolean;
  /** TEST-ONLY `?rooftop=1`, `?complete=all|<silver id>`, `?level=<n>`: set progress, then land there. */
  shortcut?: VentureTestShortcut | null;
  /** TEST-ONLY `?iconSet=<venture id>`: offer that business's logo icons instead of this venture's. */
  iconSetOverride?: string | null;
  /** Test route only. Which Grow expand list to show. */
  cohort?: LevelCohort | null;
  /** TEST-ONLY `?templates=1`: open the workbook on the Templates tab. */
  openTemplates?: boolean;
  /** TEST-ONLY `?sheet=<id>`: open the workbook on that page. */
  openSheet?: string | null;
  /** TEST-ONLY `?workbookLevel=<n>`: open the workbook on that level's tab. */
  openWorkbookLevel?: number | null;
  /** TEST-ONLY `?bronze=<id>`: open that door's task. */
  openBronze?: string | null;
  /** TEST-ONLY `?silverWorkbook=<silver id>`: finish through that silver and open its workbook page. */
  openSilverWorkbook?: string | null;
  /**
   * Signed-in Launchpad route. Starts on the shop-front home and ignores
   * shortcuts, resets, draft jumps, and the test shell.
   */
  live?: boolean;
  /**
   * Guest on the signed-in route (live only). They see the shop front and can
   * play Levels 1 and 2 with progress kept on the device. The next floor asks
   * them to create an account. Never set for a learner or a parent.
   */
  guest?: boolean;
  /** Unapproved under_13: no Level 3 or above. Null for everyone else. */
  levelCap?: number | null;
  /**
   * Signed-in parent exploring the same flow (live only). Progress stays in a
   * parent device copy. Learner database saves and the parent-approval stop
   * are not used. Never set for a learner.
   */
  parentExplore?: boolean;
}) {
  const parentExplore = live && parentExploreRequested && !guestRequested;
  const guest = live && guestRequested && !parentExplore;
  const storageScope: VentureTestStorageScope = parentExplore ? "parent" : "device";
  const initialVentureId = live ? null : requestedVentureId;
  const reset = live ? false : resetRequested;
  const shortcut = live ? null : shortcutRequested;
  const iconSetOverride = live ? null : iconSetRequested;
  const cohort = live ? null : cohortRequested;
  const openTemplates = live ? false : openTemplatesRequested;
  const openSheet = live ? null : openSheetRequested;
  const openWorkbookLevel = live ? null : openWorkbookLevelRequested;
  const openBronze = live ? null : openBronzeRequested;
  const openSilverWorkbook = live ? null : openSilverWorkbookRequested;
  const [ventureId, setVentureId] = useState<string | null>(initialVentureId);
  const [progress, setProgress] = useState<VentureTestProgress | null>(null);
  const [inProgress, setInProgress] = useState<InProgressVenture[] | null>(null);
  const [view, setView] = useState<View>({ screen: "home" });
  /** Open handbook: from home (read-only, any In Progress business) or the building (editable). */
  const [handbook, setHandbook] = useState<{
    ventureId: string;
    entry: "home" | "building";
    /** Opened from the corridor's workbook button (Back to the lift keeps the button); the workbook still opens on page 1. */
    openSilverId?: string;
    openSheet?: string;
    openLevel?: number;
    /** "Back to the lift" lands on this floor's corridor (defaults to the current floor). */
    level?: number;
    openTemplates?: boolean;
  } | null>(null);
  const closeHandbook = useCallback(() => setHandbook(null), []);
  const visitRecorded = useRef(false);
  const setLaunchpadFrame = useSetLaunchpadFrame();
  const ventureFrame =
    live &&
    !handbook &&
    (view.screen === "onboarding" ||
      view.screen === "building" ||
      view.screen === "corridor" ||
      view.screen === "doors" ||
      view.screen === "lift");
  useEffect(() => {
    setLaunchpadFrame(ventureFrame);
    return () => setLaunchpadFrame(false);
  }, [ventureFrame, setLaunchpadFrame]);
  const remember = useCallback(
    (id: string, next: VentureTestProgress, onboardingSeen = hasSeenVentureTestOnboarding(id, storageScope)) => {
      // Parents keep a separate device copy. They never stamp or write learner rows.
      if (live && !parentExplore) noteAnswerStamps(id, loadVentureTestProgress(id, storageScope), next);
      saveVentureTestProgress(id, next, storageScope);
      if (!live || parentExplore || levelCap != null) return;
      const content = ventures[id];
      scheduleLaunchpadLearnerSave({
        route: "dashboard",
        ventureId: id,
        versionId: content?.ok ? content.versionId : null,
        contentHash: content?.ok ? content.contentHash : null,
        floors: content?.ok ? content.payload.floors : [],
        progress: next,
        onboardingSeen,
      });
    },
    [live, parentExplore, levelCap, storageScope, ventures],
  );
  const ventureTitle = ventureId ? (ventureTitles[ventureId] ?? ventureId) : "";
  // TEST COPY: the fallback venture is the one asked for, then the reference kit, then any loaded venture.
  const primaryId = initialVentureId ?? (ventures[REFERENCE_KIT_ID] ? REFERENCE_KIT_ID : (Object.keys(ventures)[0] ?? REFERENCE_KIT_ID));
  const served = (ventureId && ventures[ventureId]) || ventures[primaryId];
  activateVentureLabels(served?.ok ? served.payload : null);
  const contentSource = served?.ok ? (served.source === "seed" ? "seed" : "db") : undefined;
  const contentHash = served?.ok ? served.contentHash : undefined;
  const focusOverlay = (children: ReactNode) => (
    <div className={`fixed inset-0 overflow-hidden bg-white ${LAYER_CLASS.overlay}`} data-launchpad-focus="">
      <VentureTestShell focus contentSource={contentSource} contentHash={contentHash}>
        {children}
      </VentureTestShell>
    </div>
  );
  const shell = (children: ReactNode, focus = false) => {
    if (!live) {
      return (
        <VentureTestShell focus={focus} contentSource={contentSource} contentHash={contentHash}>
          {children}
        </VentureTestShell>
      );
    }
    if (focus) return focusOverlay(children);
    if (view.screen === "home") {
      return (
        <div className="mx-auto flex min-h-0 w-full min-w-0 max-w-md flex-1 flex-col bg-white [--lp-home-inset:16px]" data-launchpad-route="live">
          {children}
        </div>
      );
    }
    return (
      <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-white" data-launchpad-frame="">
        {children}
      </div>
    );
  };

  const [guestPromptOpen, setGuestPromptOpen] = useState(false);
  const [levelHold, setLevelHold] = useState(false);
  const guestFinishShown = useRef(false);

  const go = useCallback(
    (next: View) => {
      // A guest plays Levels 1 and 2. The lift past Level 2, Level 3, Level 4, and the rooftop ask for an account.
      if (guest && guestLaunchpadNeedsAccount(next)) {
        setGuestPromptOpen(true);
        return;
      }
      if (
        levelCap != null &&
        ((next.screen === "corridor" || next.screen === "doors" || next.screen === "workbook") &&
          next.level > levelCap ||
          next.screen === "lift" && (next.rooftop || next.from >= levelCap) ||
          next.screen === "rooftop")
      ) {
        setLevelHold(true);
        return;
      }
      setLevelHold(false);
      setHandbook(null);
      setView(next);
      window.scrollTo({ top: 0 });
    },
    [guest, levelCap],
  );

  const openVenture = useCallback(
    (id: string) => {
      setVentureId(id);
      setProgress(loadVentureTestProgress(id, storageScope));
      go({ screen: hasSeenVentureTestOnboarding(id, storageScope) ? "building" : "onboarding" });
    },
    [go, storageScope],
  );

  /** Home Continue: resume the last bronze step, or the next incomplete bronze. */
  const continueVenture = useCallback(
    (id: string) => {
      const content = ventures[id];
      if (!content?.ok) return openVenture(id);
      const loaded = loadVentureTestProgress(id, storageScope);
      const seen = hasSeenVentureTestOnboarding(id, storageScope);
      const target = resolveContinueResume({
        progress: loaded,
        floors: content.payload.floors,
        onboardingSeen: seen,
      });
      let nextProgress = loaded;
      if (target.screen === "workbook") {
        const floor = content.payload.floors.find((item) => item.level === target.level);
        const bronze = floor?.silvers.find((silver) => silver.id === target.silverId)?.bronzes.find((item) => item.id === target.bronzeId);
        const task = bronze?.tasks[target.index];
        if (task && isTaskOpen(loaded, task.id)) {
          nextProgress = restoreTaskDraft(loaded, task.id);
          remember(id, nextProgress);
        }
      }
      setVentureId(id);
      setProgress(nextProgress);
      if (target.screen === "onboarding") {
        go({ screen: "onboarding" });
        return;
      }
      if (target.screen === "building") {
        go({ screen: seen || nextProgress.completedTaskIds.length > 0 ? "building" : "onboarding" });
        return;
      }
      go(target);
    },
    [go, openVenture, remember, storageScope, ventures],
  );

  /** Go on an open task from the home tile: into the venture, the draft restored, on the page left. */
  const openTaskFromHome = useCallback(
    (id: string, taskId: string) => {
      const c = ventures[id];
      if (!c?.ok) return;
      const p = loadVentureTestProgress(id, storageScope);
      const ref = openTasks(p, c.payload.floors).find((t) => t.taskId === taskId);
      if (!ref) return openVenture(id);
      const page = draftPageOf(p, taskId);
      const restored = restoreTaskDraft(p, taskId);
      remember(id, restored);
      setVentureId(id);
      setProgress(restored);
      go({ screen: "workbook", level: ref.level, silverId: ref.silverId, bronzeId: ref.bronzeId, index: ref.taskIndex, ...(page ? { page } : {}) });
    },
    [go, openVenture, ventures, remember, storageScope],
  );

  const toHome = useCallback(() => {
    setInProgress(loadInProgress(liveVentureIds(), ventureTitles, ventures, storageScope));
    go({ screen: "home" });
  }, [go, storageScope, ventureTitles, ventures]);

  useEffect(() => {
    if (reset) {
      for (const id of new Set([...liveVentureIds(), ...(initialVentureId ? [initialVentureId] : [])])) clearVentureTestProgress(id, storageScope);
    }
    const shortcutContent = shortcut && initialVentureId ? ventures[initialVentureId] : undefined;
    const applied =
      shortcut && initialVentureId && shortcutContent?.ok
        ? applyVentureTestShortcut(shortcut, shortcutContent.payload.floors, loadVentureTestProgress(initialVentureId, storageScope))
        : null;
    const loaded = initialVentureId ? ventures[initialVentureId] : undefined;
    const bronzeLanding = openBronze && loaded?.ok ? bronzeTaskView(loaded.payload.floors, openBronze) : null;
    if (openSilverWorkbook && initialVentureId && loaded?.ok) {
      const through = applyVentureTestShortcut({ kind: "through-silver", silverId: openSilverWorkbook }, loaded.payload.floors, loadVentureTestProgress(initialVentureId, storageScope));
      const floor = loaded.payload.floors.find((item) => item.silvers.some((silver) => silver.id === openSilverWorkbook));
      if (through && floor) {
        const sampled = withShortcutSampleAnswers(
          through.progress,
          loaded.payload.floors,
          iconSetOverride ?? initialVentureId,
          tileName(initialVentureId) ?? ventureTitles[initialVentureId] ?? initialVentureId,
        );
        saveVentureTestProgress(initialVentureId, sampled, storageScope);
        markVentureTestOnboardingSeen(initialVentureId, storageScope);
        setInProgress(loadInProgress(liveVentureIds(), ventureTitles, ventures, storageScope));
        setVentureId(initialVentureId);
        setProgress(sampled);
        go({ screen: "corridor", level: floor.level, entering: false });
        setHandbook({ ventureId: initialVentureId, entry: "building", level: floor.level, openSilverId: openSilverWorkbook });
        return;
      }
    }
    if (applied && initialVentureId && shortcutContent?.ok) {
      const sampled = withShortcutSampleAnswers(
        applied.progress,
        shortcutContent.payload.floors,
        iconSetOverride ?? initialVentureId,
        tileName(initialVentureId) ?? ventureTitles[initialVentureId] ?? initialVentureId,
      );
      const shortcutProgress = applied.land.screen === "rooftop" ? { ...sampled, complete: true as const } : sampled;
      saveVentureTestProgress(initialVentureId, shortcutProgress, storageScope);
      markVentureTestOnboardingSeen(initialVentureId, storageScope);
      setInProgress(loadInProgress(liveVentureIds(), ventureTitles, ventures, storageScope));
      setVentureId(initialVentureId);
      setProgress(shortcutProgress);
      go(bronzeLanding ?? (applied.land.screen === "corridor" ? { ...applied.land, entering: true } : applied.land));
      if (!bronzeLanding && openSheet) setHandbook({ ventureId: initialVentureId, entry: "building", openSheet });
      else if (!bronzeLanding && openWorkbookLevel) setHandbook({ ventureId: initialVentureId, entry: "building", openLevel: openWorkbookLevel });
      else if (!bronzeLanding && openTemplates) setHandbook({ ventureId: initialVentureId, entry: "building", openTemplates: true });
      return;
    }
    if (bronzeLanding && initialVentureId && loaded?.ok) {
      markVentureTestOnboardingSeen(initialVentureId, storageScope);
      setInProgress(loadInProgress(liveVentureIds(), ventureTitles, ventures, storageScope));
      setVentureId(initialVentureId);
      setProgress(loadVentureTestProgress(initialVentureId, storageScope));
      go(bronzeLanding);
      return;
    }
    setInProgress(loadInProgress(liveVentureIds(), ventureTitles, ventures, storageScope));
    if (initialVentureId) openVenture(initialVentureId);
    // Run once per load; reset, the shortcuts and the deep link come from the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Parent approval stop (the signed-in Launchpad and the preview test route).
   * Opening the gated door asks the server whether this learner needs a parent's OK.
   * Guests, parents exploring, and learners flagged 18+ go straight to the task,
   * and no parent request is sent.
 * Under 18, and unknown flags (null or missing, including beta save accounts),
 * see the stop. A linked parent gets a Parent Hub message. No linked parent
 * is asked for a parent email. After that email is sent, the stop says so.
 * Anything unclear fails closed (retry), never open.
   */
  const stopActive = view.screen === "workbook" && view.bronzeId === PARENT_APPROVAL_GATED_BRONZE_ID && ventureId !== null;
  const [stopState, setStopState] = useState<ParentApprovalStopState | "open">("checking");
  const [stopAttempt, setStopAttempt] = useState(0);
  useLayoutEffect(() => {
    if (!stopActive || !ventureId) return;
    // A parent exploring is not the learner this stop is for. Do not ask the server.
    if (parentExplore) {
      setStopState("open");
      return;
    }
    let cancelled = false;
    setStopState("checking");
    void (async () => {
      try {
        let gate = await loadLaunchpadApprovalGate(ventureId);
        if (gate.applies && gate.status === "none" && !gate.needsParentEmail) {
          gate = await requestLaunchpadParentApproval(ventureId);
        }
        if (cancelled) return;
        if (!gate.applies || gate.status === "approved") setStopState("open");
        else if (gate.needsParentEmail && gate.status === "none") setStopState("need-email");
        else if (gate.needsParentEmail) setStopState("invited");
        else if (gate.status === "declined") setStopState("declined");
        else setStopState("pending");
      } catch {
        if (!cancelled) setStopState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [stopActive, ventureId, stopAttempt, parentExplore]);

  useEffect(() => {
    // A guest is not counted as a learner visit. A parent exploring is.
    if (!live || guest || visitRecorded.current || view.screen !== "home" || !inProgress || !ventures[primaryId]?.ok) return;
    visitRecorded.current = true;
    recordUsageEvent("launchpad_visit");
  }, [live, guest, view.screen, inProgress, ventures, primaryId]);

  useEffect(() => {
    if (!live || parentExplore) return;
    const ids = ventureId ? [ventureId] : liveVentureIds().filter((id) => ventures[id]?.ok);
    if (!ids.length) return;
    let cancelled = false;
    void Promise.all(
      ids.map(async (id) => {
        const content = ventures[id];
        if (!content?.ok) return null;
        const merged = await hydrateLaunchpadLearnerProgress({
          route: "dashboard",
          ventureId: id,
          versionId: content.versionId,
          contentHash: content.contentHash,
          floors: content.payload.floors,
          progress: loadVentureTestProgress(id, storageScope),
          onboardingSeen: hasSeenVentureTestOnboarding(id, storageScope),
        });
        if (!merged) return null;
        if (merged.onboardingSeen) markVentureTestOnboardingSeen(id, storageScope);
        return { id, progress: merged.progress };
      }),
    ).then((results) => {
      if (cancelled) return;
      const restored = results.filter((item): item is { id: string; progress: VentureTestProgress } => item !== null);
      if (!restored.length) return;
      if (ventureId) {
        const current = restored.find((item) => item.id === ventureId);
        if (current) setProgress(current.progress);
      }
      setInProgress(loadInProgress(liveVentureIds(), ventureTitles, ventures, storageScope));
    });
    return () => {
      cancelled = true;
    };
  }, [live, parentExplore, storageScope, ventureId, ventures, ventureTitles]);

  useEffect(() => {
    if (!ventureId || !progress || view.screen !== "workbook") return;
    const resume = {
      bronzeId: view.bronzeId,
      taskIndex: view.index,
      ...(view.page && view.page > 0 ? { page: view.page } : {}),
    };
    if (resumeCursorsEqual(progress.resume, resume)) return;
    const next = { ...progress, resume };
    setProgress(next);
    remember(ventureId, next);
  }, [view, ventureId, progress, remember]);

  useEffect(() => {
    if (view.screen !== "lift") return;
    const t = window.setTimeout(() => {
      if (view.rooftop) {
        if (ventureId && progress) {
          const next: VentureTestProgress = {
            ...progress,
            completedTaskIds: progress.completedTaskIds ?? [],
            complete: true,
          };
          remember(ventureId, next);
          setProgress(next);
        }
        go({ screen: "rooftop" });
        return;
      }
      go({ screen: "corridor", level: view.from + 1, entering: true });
    }, LIFT_MS);
    return () => window.clearTimeout(t);
  }, [view, go, ventureId, progress, remember]);

  // A guest who has finished the last free floor (Level 2) and is back on its corridor is asked once to create an account.
  const guestFreeFloor = guest && ventureId ? ventures[ventureId] : undefined;
  const guestFreeLevelDone =
    guestFreeFloor?.ok && progress
      ? (() => {
          const free = guestFreeFloor.payload.floors.find((f) => f.level === GUEST_LAUNCHPAD_LAST_FREE_LEVEL);
          return free ? isFloorDone(progress, free) : false;
        })()
      : false;
  useEffect(() => {
    if (!guest || guestFinishShown.current || !guestFreeLevelDone || handbook) return;
    if (view.screen !== "corridor" || view.level !== GUEST_LAUNCHPAD_LAST_FREE_LEVEL) return;
    guestFinishShown.current = true;
    setGuestPromptOpen(true);
  }, [guest, guestFreeLevelDone, handbook, view]);
  const guestPrompt = guest ? <GuestExplorePrompt isOpen={guestPromptOpen} onClose={() => setGuestPromptOpen(false)} /> : null;
  const under13Stop = copyMatrix.dashboard.launchpad.under13LevelStop;
  const levelHoldScreen = levelHold ? (
    <section className="mx-5 flex flex-1 flex-col justify-center gap-3 py-8" data-launchpad-under13-stop>
      <h2 className="font-heading text-2xl font-extrabold text-nga-ink">{under13Stop.title}</h2>
      <p className="font-sans text-base text-nga-slate">{under13Stop.body}</p>
      <button type="button" className="font-heading font-bold text-nga-secondary" onClick={() => setLevelHold(false)}>
        {under13Stop.back}
      </button>
    </section>
  ) : null;

  if (view.screen === "home") {
    const dogWalking = ventures[primaryId];
    if (live && !dogWalking?.ok) {
      return (
        <SurfaceCopyProvider value={surfaceCopyFrom(undefined)}>
          {shell(<VentureUnavailable onBack={toHome} />)}
        </SurfaceCopyProvider>
      );
    }
    const homeVenture = dogWalking?.ok ? dogWalking : Object.values(ventures).find((item) => item.ok);
    const homeSurface = surfaceCopyFrom(homeVenture?.ok ? homeVenture.payload.surface : undefined, homeVenture?.ok ? isLegacyPayload(homeVenture.payload) : false);
    return (
      <SurfaceCopyProvider value={homeSurface}>
      {shell(
        <>
        {inProgress ? (
          <LaunchpadHome
            inProgress={inProgress}
            openVentureIds={Object.keys(ventures).filter((id) => ventures[id]?.ok)}
            onOpenVenture={openVenture}
            onContinueVenture={continueVenture}
            onOpenHandbook={(id) => {
              const content = ventures[id];
              const level = content?.ok ? workbookLandingLevel(loadVentureTestProgress(id, storageScope), content.payload.floors) : undefined;
              setHandbook({ ventureId: id, entry: "home", ...(level != null ? { openLevel: level } : {}) });
            }}
            onOpenTask={openTaskFromHome}
          />
        ) : null}
        {!live && handbook?.entry === "home" && ventures[handbook.ventureId]?.ok
          ? (() => {
              const id = handbook.ventureId;
              const c = ventures[id]!;
              if (!c.ok) return null;
              activateVentureLabels(c.payload);
              const p = loadVentureTestProgress(id, storageScope);
              return (
                <Handbook
                  entry="home"
                  businessName={handbookBusinessName(p, c.payload.floors, tileName(id) ?? ventureTitles[id] ?? id)}
                  floors={c.payload.floors}
                  progress={p}
                  iconVentureId={iconSetOverride ?? id}
                  scopeLevel={handbook.openLevel}
                  onBackToLift={closeHandbook}
                  backLabel={homeSurface.workbook.backToLaunchpad}
                  onClose={closeHandbook}
                />
              );
            })()
          : null}
        </>,
      )}
      {live && handbook?.entry === "home" && ventures[handbook.ventureId]?.ok
        ? (() => {
            const id = handbook.ventureId;
            const c = ventures[id]!;
            if (!c.ok) return null;
            activateVentureLabels(c.payload);
            const p = loadVentureTestProgress(id, storageScope);
            return focusOverlay(
              <Handbook
                entry="home"
                businessName={handbookBusinessName(p, c.payload.floors, tileName(id) ?? ventureTitles[id] ?? id)}
                floors={c.payload.floors}
                progress={p}
                iconVentureId={iconSetOverride ?? id}
                scopeLevel={handbook.openLevel}
                onBackToLift={closeHandbook}
                backLabel={homeSurface.workbook.backToLaunchpad}
                onClose={closeHandbook}
              />,
            );
          })()
        : null}
      {levelHoldScreen}
      {guestPrompt}
      </SurfaceCopyProvider>
    );
  }

  const content = ventureId ? ventures[ventureId] : undefined;
  if (ventureId && !content?.ok) {
    return (
      <SurfaceCopyProvider value={surfaceCopyFrom(undefined)}>
        {shell(<VentureUnavailable onBack={toHome} />)}
      </SurfaceCopyProvider>
    );
  }

  if (!progress || !ventureId || !content?.ok) {
    // White frame while the local progress stub loads.
    return shell(null);
  }
  const floors = content.payload.floors;
  const surface = surfaceCopyFrom(content.payload.surface, isLegacyPayload(content.payload));

  const save = (next: VentureTestProgress) => {
    setProgress(next);
    remember(ventureId, next);
  };

  const iconVentureId = iconSetOverride ?? ventureId;
  const setAnswer = (answerKey: string, answer: Parameters<typeof setProgressAnswer>[2]) =>
    save(setProgressAnswer(progress, answerKey, answer));

  /**
   * Opens a task from a door, a Come back marker or a Finish this link. A task
   * left open gets its draft back and lands on the page the learner left.
   */
  const openTask = (where: { level: number; silverId: string; bronzeId: string }, index: number) => {
    const floor = floorAt(floors, where.level);
    const task = floor.silvers.find((s) => s.id === where.silverId)?.bronzes.find((b) => b.id === where.bronzeId)?.tasks[index];
    if (task && isTaskOpen(progress, task.id)) {
      const page = draftPageOf(progress, task.id);
      save(restoreTaskDraft(progress, task.id));
      go({ screen: "workbook", ...where, index, ...(page ? { page } : {}) });
      return;
    }
    go({ screen: "workbook", ...where, index });
  };

  const toBuilding = () => go({ screen: "building" });
  const toCorridor = (level: number) => () => go({ screen: "corridor", level, entering: false });

  let body: ReactNode;
  switch (view.screen) {
    case "onboarding":
      body = (
        <VentureOnboarding
          floors={buildingFloors(progress, floors)}
          onStart={() => {
            markVentureTestOnboardingSeen(ventureId, storageScope);
            remember(ventureId, progress, true);
            toBuilding();
          }}
        />
      );
      break;
    case "building": {
      const cta = buildingCta(progress, floors);
      const level = currentLevel(progress, floors);
      body = (
        <section className={live ? "flex h-full min-h-0 flex-1 flex-col overflow-hidden" : "flex flex-1 flex-col"}>
          <BackCrumb label={surface.chrome.launchpad} onClick={toHome} />
          <Heading>{ventureTitle}</Heading>
          {live ? (
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
              <VentureBuilding
                fit
                floors={buildingFloors(progress, floors)}
                label={
                  cta.kind === "rooftop"
                    ? `${ventureTitle} building. Every floor is done. Tap a floor to look inside.`
                    : `${ventureTitle} building. Level ${level} is open. Tap a floor to look inside.`
                }
                onSelectFloor={(l) => go({ screen: "corridor", level: l, entering: true })}
              />
            </div>
          ) : (
            <VentureBuilding
              floors={buildingFloors(progress, floors)}
              label={
                cta.kind === "rooftop"
                  ? `${ventureTitle} building. Every floor is done. Tap a floor to look inside.`
                  : `${ventureTitle} building. Level ${level} is open. Tap a floor to look inside.`
              }
              // Any floor can be tapped; floors above the current one open as a preview.
              onSelectFloor={(l) => go({ screen: "corridor", level: l, entering: true })}
            />
          )}
          <div className={live ? "mx-5 -mt-1.5 flex shrink-0 items-center gap-3 pb-4" : "mx-5 -mt-1.5 flex items-center gap-3 pb-4"}>
            <button
              type="button"
              className={`${BTN_PRIMARY} min-w-0`}
              onClick={() => go(cta.kind === "rooftop" ? { screen: "lift", from: floors.length, rooftop: true } : { screen: "corridor", level: cta.level, entering: true })}
            >
              {cta.label}
            </button>
            {hasHandbook(progress, floors) && <HandbookButton onClick={() => setHandbook({ ventureId, entry: "building" })} />}
          </div>
        </section>
      );
      break;
    }
    case "rooftop":
      body = (
        <BuildCompleteScreen
          copy={surface.buildComplete}
          terraceLabel={surface.buildComplete.terrace}
          levelCount={floors.length}
          onWorkbook={() => setHandbook({ ventureId, entry: "building" })}
          onLaunchpad={toHome}
        />
      );
      break;
    case "corridor": {
      const floor = floorAt(floors, view.level);
      const states = silverStates(progress, floors, floor);
      const done = isFloorDone(progress, floor);
      const next = view.level < floors.length ? floorAt(floors, view.level + 1) : null;
      body = (
        <FloorTemplate
          key={`${view.level}-${view.entering}`}
          floorType={floor.floorType}
          level={floor.level}
          floorName={floor.name}
          goal={floor.gold.title}
          entering={view.entering}
          silvers={floor.silvers.map((s, i) => {
            const firstOpen = openTasksInSilver(progress, s, floor.level)[0];
            return {
              id: s.id,
              title: s.title,
              state: states[i] ?? "locked",
              onComeBack: firstOpen ? () => openTask(firstOpen, firstOpen.taskIndex) : undefined,
            };
          })}
          complete={
            done
              ? {
                  nextLevel: next ? next.level : null,
                  onLift: next ? () => go({ screen: "lift", from: floor.level }) : null,
                  onRooftop: !next && isBuildingDone(progress, floors) ? () => go({ screen: "lift", from: floor.level, rooftop: true }) : null,
                }
              : undefined
          }
          workbook={{
            label: WORKBOOK_FLOOR_LABEL,
            popIn: Boolean(view.workbookCue?.popIn && !done),
            onOpen: () =>
              setHandbook({ ventureId, entry: "building", openSilverId: view.workbookCue?.silverId, level: floor.level, openLevel: floor.level }),
          }}
          onBack={toBuilding}
          onOpenSilver={(silverId) => {
            const target = floor.silvers.find((item) => item.id === silverId);
            if (target?.bronzes.some(bronzeHasVoice)) primeStoryAudioFromGesture();
            go({ screen: "doors", level: floor.level, silverId });
          }}
        />
      );
      break;
    }
    case "doors": {
      const floor = floorAt(floors, view.level);
      const silverIndex = floor.silvers.findIndex((s) => s.id === view.silverId);
      const silver = floor.silvers[silverIndex]!;
      // Pricing keeps Final door titles. Built doors follow progress.
      // A placeholder door stays locked and does not block the next built door.
      const pricing = silver.title === "Pricing";
      const pricingBuilt = pricing && silver.bronzes.some((b) => !b.placeholder);
      const open = (pricing && !pricingBuilt ? false : silverStates(progress, floors, floor)[silverIndex] !== "locked");
      const states = pricing ? pricingBronzeStates(progress, silver, open) : bronzeStates(progress, silver, open);
      body = (
        <BronzeDoors
          level={floor.level}
          silverTitle={silver.title}
          bronzes={silver.bronzes.map((b, i) => ({
            id: b.id,
            title: b.title,
            subtitle: b.subtitle,
            state: states[i] ?? "locked",
            comeBack: open && !b.placeholder && bronzeHasOpenTask(progress, b),
          }))}
          lockedNote={pricing && !pricingBuilt ? surface.chrome.doorsNotOpen : lockedDoorsNote(progress, floors, floor, silverIndex)}
          onBuilding={toBuilding}
          onCorridor={toCorridor(floor.level)}
          onOpenBronze={(bronzeId) => {
            const bronze = silver.bronzes.find((b) => b.id === bronzeId);
            if (!bronze) return;
            if (bronzeHasVoice(bronze)) primeStoryAudioFromGesture();
            // No task list: the door opens the first unfinished task (or the first, to review).
            openTask({ level: floor.level, silverId: silver.id, bronzeId }, bronzeEntryTaskIndex(progress, bronze));
          }}
        />
      );
      break;
    }
    case "workbook": {
      const floor = floorAt(floors, view.level);
      const silver = floor.silvers.find((s) => s.id === view.silverId)!;
      const bronze = silver.bronzes.find((b) => b.id === view.bronzeId)!;
      const tasks = bronze.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        done: progress.completedTaskIds.includes(t.id),
        screens: t.screens,
        ctaLabel: t.ctaLabel,
      }));
      if (bronze.id === PARENT_APPROVAL_GATED_BRONZE_ID && stopState !== "open") {
        body = (
          <ParentApprovalStop
            state={stopState}
            onBack={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onRetry={() => setStopAttempt((n) => n + 1)}
            onInvited={() => setStopState("invited")}
          />
        );
        break;
      }
      const where = { level: floor.level, silverId: silver.id, bronzeId: bronze.id };
      const index = view.index;
      const current = bronze.tasks[index];
      const answers = progress.answers ?? {};
      const pages = current?.paged ? taskPages(current, answers, floors) : null;
      const pageIndex = pages ? Math.min(view.page ?? 0, Math.max(0, pages.length - 1)) : 0;
      const page = pages?.[pageIndex];
      const answered = page ? isPageAnswered(page.screen, answers) : current ? isTaskAnswered(current, answers, floors) : true;
      const goalPages = pages?.filter((p) => p.goal) ?? [];
      const eyebrow = page?.goal
        ? `Goal ${goalPages.indexOf(page) + 1} of ${goalPages.length}`
        : current?.kind === "real-world"
          ? surface.chrome.realWorld
          : current && current.screens.some(isIdentityPicker)
            ? silver.title
            : undefined;
      /** Pages of the task before `i` (Previous from a first page lands on its last page). */
      const lastPageOf = (i: number) => {
        const t = bronze.tasks[i];
        return t?.paged ? Math.max(0, taskPages(t, answers, floors).length - 1) : undefined;
      };
      /**
       * After a bronze's last task is saved. The last bronze of a silver opens
       * the workbook on that silver's page. Closing it shows the corridor.
       * Any earlier bronze goes back to the doors.
       */
      const settle = (updated: VentureTestProgress) => {
        save(updated);
        const adv = advanceAfterTask(updated, floor, silver, bronze, index);
        if (adv.kind === "task") {
          go({ screen: "workbook", ...where, index: adv.taskIndex });
          return;
        }
        const justSilver = !isSilverDone(progress, silver) && isSilverDone(updated, silver);
        if (justSilver) {
          const grow = bronze.tasks.some((task) => task.screens.some((item) => item.type === "level-up" && item.step === "grow"));
          const openSheet = grow ? "growth-plan" : silver.id === "l4-s1" ? "order-tracker" : undefined;
          setView({ screen: "corridor", level: floor.level, entering: false });
          window.scrollTo({ top: 0 });
          setHandbook({
            ventureId,
            entry: "building",
            level: floor.level,
            openSilverId: silver.id,
            ...(openSheet ? { openSheet } : {}),
          });
          return;
        }
        if (adv.kind === "bronze-done") {
          go({ screen: "doors", level: floor.level, silverId: silver.id });
          return;
        }
        go({ screen: "corridor", level: floor.level, entering: false });
      };
      /** Next / Finish (and Skip for now on the optional last goal): saves, then moves on. */
      const forward = (from: VentureTestProgress, withDefaults: boolean) => {
        const task = bronze.tasks[index];
        if (!task) return;
        // A rank order left as shown is saved as the learner's order.
        const fill = withDefaults && page ? pageDefaultAnswer(page.screen, answers) : null;
        const base = fill ? setProgressAnswer(from, fill.answerKey, fill.answer) : from;
        if (pages && pageIndex < pages.length - 1) {
          if (fill) save(base);
          go({ screen: "workbook", ...where, index, page: pageIndex + 1 });
          return;
        }
        settle(completeTask(base, task.id));
      };
      // Final J11: the optional last goal reads "Add this goal" (on once something is typed) with "Skip for now".
      const costScreen = current?.screens.find((s) => s.type === "know-your-cost");
      if (costScreen && costScreen.type === "know-your-cost" && current) {
        const taskId = current.id;
        body = (
          <KnowYourCostFlow
            key={`${costScreen.id}:${view.costStep?.name ?? "hub"}:${view.costStep?.name === "service" ? view.costStep.serviceId : ""}`}
            screen={costScreen}
            floors={floors}
            answers={answers}
            levelName={floor.name}
            silverTitle={silver.title}
            businessName={identityAnswerOf(answers, IDENTITY_ANSWER_KEY)?.name?.trim() ?? ""}
            initialStep={view.costStep}
            onBuilding={toBuilding}
            onCorridor={toCorridor(floor.level)}
            onExit={(answer) => {
              save(setProgressAnswer(progress, costScreen.answerKey, answer));
              go({ screen: "doors", level: floor.level, silverId: silver.id });
            }}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, costScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const priceScreen = current?.screens.find((s) => s.type === "set-price");
      if (priceScreen && priceScreen.type === "set-price" && current) {
        const taskId = current.id;
        body = (
          <SetPriceFlow
            screen={priceScreen}
            floors={floors}
            answers={answers}
            onExit={(answer) => {
              save(setProgressAnswer(progress, priceScreen.answerKey, answer));
              go({ screen: "doors", level: floor.level, silverId: silver.id });
            }}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, priceScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const jobsScreen = current?.screens.find((s) => s.type === "jobs-to-cover");
      if (jobsScreen && jobsScreen.type === "jobs-to-cover" && current) {
        const taskId = current.id;
        body = (
          <JobsCoverFlow
            screen={jobsScreen}
            floors={floors}
            answers={answers}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, jobsScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const productVisionScreen = current?.screens.find((s) => s.type === "product-vision");
      if (productVisionScreen && productVisionScreen.type === "product-vision" && current) {
        const taskId = current.id;
        body = (
          <ProductVisionFlow
            screen={productVisionScreen}
            floors={floors}
            answers={answers}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, productVisionScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const productSellScreen = current?.screens.find((s) => s.type === "product-sell-upgrade");
      if (productSellScreen && productSellScreen.type === "product-sell-upgrade" && current) {
        const taskId = current.id;
        body = (
          <ProductSellUpgradeFlow
            screen={productSellScreen}
            floors={floors}
            answers={answers}
            onExit={() => (index > 0 ? go({ screen: "workbook", ...where, index: index - 1 }) : go({ screen: "doors", level: floor.level, silverId: silver.id }))}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, productSellScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const offerScreen = current?.screens.find((s) => s.type === "offer-loop");
      if (offerScreen && offerScreen.type === "offer-loop" && current) {
        const taskId = current.id;
        body = (
          <OfferLoopFlow
            screen={offerScreen}
            floors={floors}
            answers={answers}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, offerScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const customerScreen = current?.screens.find((s) => s.type === "customer-check");
      if (customerScreen && customerScreen.type === "customer-check" && current) {
        const taskId = current.id;
        body = (
          <CustomerCheckFlow
            screen={customerScreen}
            floors={floors}
            answers={answers}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, customerScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const competitorScreen = current?.screens.find((s) => s.type === "competitor-check");
      if (competitorScreen && competitorScreen.type === "competitor-check" && current) {
        const taskId = current.id;
        body = (
          <CompetitorFlow
            screen={competitorScreen}
            floors={floors}
            answers={answers}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, competitorScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const fundingScreen = current?.screens.find((s) => s.type === "funding-start");
      if (fundingScreen && fundingScreen.type === "funding-start" && current) {
        const taskId = current.id;
        body = (
          <FundingFlow
            screen={fundingScreen}
            answers={answers}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onGoToCosts={() => {
              const found = findKnowYourCost(floors);
              if (!found) return;
              go({
                screen: "workbook",
                level: found.floor.level,
                silverId: found.silver.id,
                bronzeId: found.bronze.id,
                index: found.taskIndex,
              });
            }}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, fundingScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const levelUpScreen = current?.screens.find((s) => s.type === "level-up");
      if (levelUpScreen && levelUpScreen.type === "level-up" && current) {
        const taskId = current.id;
        const sessionCohort = readGuestAccessSession()?.curriculumCohort;
        const track: LevelCohort = cohort ?? (sessionCohort === "explorer" || sessionCohort === "maverick" ? sessionCohort : "pathfinder");
        body = (
          <LevelUpFlow
            screen={levelUpScreen}
            answers={answers}
            cohort={track}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onSave={(answer) => save(setProgressAnswer(progress, levelUpScreen.answerKey, answer))}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, levelUpScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const pictureScreen = current?.screens.find((s) => s.type === "picture");
      if (pictureScreen && pictureScreen.type === "picture" && current) {
        const taskId = current.id;
        body = (
          <PictureFlow
            screen={pictureScreen}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={() => settle(completeTask(progress, taskId))}
          />
        );
        break;
      }
      const productSalesScreen = current?.screens.find((s) => s.type === "product-sales");
      if (productSalesScreen && productSalesScreen.type === "product-sales" && current) {
        body = (
          <ProductSalesFlow
            key={productSalesScreen.id}
            screen={productSalesScreen}
            answers={answers}
            floors={floors}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, productSalesScreen.answerKey, answer), current.id))}
            onSaveAnswer={(answerKey, answer) => save(setProgressAnswer(progress, answerKey, answer))}
            onOpenBronze={(bronzeId) => {
              const target = silver.bronzes.find((b) => b.id === bronzeId);
              if (target) openTask({ level: floor.level, silverId: silver.id, bronzeId }, 0);
            }}
          />
        );
        break;
      }
      const deliveryScreen = current?.screens.find((s) => s.type === "delivery");
      if (deliveryScreen && deliveryScreen.type === "delivery" && current) {
        body = (
          <DeliveryFlow
            screen={deliveryScreen}
            answers={answers}
            floors={floors}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, deliveryScreen.answerKey, answer), current.id))}
          />
        );
        break;
      }
      const salesScreen = current?.screens.find((s) => s.type === "sales");
      if (salesScreen && salesScreen.type === "sales" && current) {
        const taskId = current.id;
        body = (
          <SalesFlow
            screen={salesScreen}
            answers={answers}
            floors={floors}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, salesScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const readyScreen = current?.screens.find((s) => s.type === "getting-ready");
      if (readyScreen && readyScreen.type === "getting-ready" && current) {
        const taskId = current.id;
        body = (
          <GettingReadyFlow
            screen={readyScreen}
            answers={answers}
            floors={floors}
            businessName={handbookBusinessName(progress, floors, tileName(ventureId) ?? ventureTitle)}
            onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
            onSave={(answer) => save(setProgressAnswer(progress, readyScreen.answerKey, answer))}
            onFinish={(answer) => settle(completeTask(setProgressAnswer(progress, readyScreen.answerKey, answer), taskId))}
          />
        );
        break;
      }
      const lastGoal =
        pages && page && pageIndex === pages.length - 1 && page.screen.type === "short-text" && page.screen.mode === "goal" && page.screen.optional
          ? page.screen
          : null;
      const optionalLastGoal = !!lastGoal;
      const typedSomething = lastGoal
        ? lastGoal.fields.some((f) => f.input === "text" && String(fieldsOf(answers, lastGoal.answerKey)?.values?.[f.name] ?? "").trim() !== "")
        : true;
      body = (
        <TaskWorkbook
          level={floor.level}
          tasks={tasks}
          index={index}
          page={pages && page ? { index: pageIndex, count: pages.length, screen: page.screen } : undefined}
          onBuilding={toBuilding}
          onCorridor={toCorridor(floor.level)}
          // There is no task list, so Exit goes back to the bronze doors.
          onExit={() => go({ screen: "doors", level: floor.level, silverId: silver.id })}
          onJump={(i) => openTask(where, i)}
          onPrevious={() =>
            pages && pageIndex > 0
              ? go({ screen: "workbook", ...where, index, page: pageIndex - 1 })
              : go({ screen: "workbook", ...where, index: Math.max(0, index - 1), page: lastPageOf(Math.max(0, index - 1)) })
          }
          nextDisabled={!answered || !typedSomething}
          nextHint={!typedSomething ? surface.chrome.addGoalOrSkip : page ? pageHint(page, surface.chrome) : identityHint(current, surface.chrome)}
          eyebrow={eyebrow}
          onComeBackLater={
            current?.canComeBackLater && !progress.completedTaskIds.includes(current.id)
              ? () => {
                  // Partial answers go into the task's draft; the next step unlocks; back to the doors.
                  save(deferTask(progress, current, { page: pageIndex }));
                  go({ screen: "doors", level: floor.level, silverId: silver.id });
                }
              : undefined
          }
          forwardLabel={optionalLastGoal ? surface.chrome.addThisGoal : undefined}
          onSkip={
            lastGoal
              ? () => {
                  // Skip saves nothing: any half-typed answer for this goal is dropped.
                  const rest = { ...(progress.answers ?? {}) };
                  delete rest[lastGoal.answerKey];
                  forward({ ...progress, answers: rest }, false);
                }
              : undefined
          }
          onNext={() => forward(progress, true)}
        />
      );
      break;
    }
    case "lift": {
      if (view.rooftop) {
        body = <VentureLift from={view.from} toName={surface.buildComplete.terrace} destination={surface.buildComplete.terrace} />;
        break;
      }
      const to = floorAt(floors, view.from + 1);
      body = <VentureLift from={view.from} to={to.level} toName={to.name} />;
      break;
    }
  }

  return (
    <SurfaceCopyProvider value={surface}>
    {shell(
      <div className="flex min-h-0 flex-1 flex-col bg-white" data-content-source={content.source === "seed" ? "seed" : "db"} data-content-hash={content.contentHash}>
        <LaunchpadAnswersProvider value={{ iconVentureId, answers: progress.answers ?? {}, setAnswer, floors }}>{body}</LaunchpadAnswersProvider>
        {handbook?.entry === "building" && handbook.ventureId === ventureId && (live ? focusOverlay(
          <Handbook
            entry="building"
            businessName={handbookBusinessName(progress, floors, tileName(ventureId) ?? ventureTitle)}
            floors={floors}
            progress={progress}
            iconVentureId={iconVentureId}
            setAnswer={setAnswer}
            onClose={closeHandbook}
            initialSheet={handbook.openSheet}
            initialSilverId={handbook.openSilverId}
            initialLevel={handbook.openLevel}
            initialTemplates={handbook.openTemplates}
            onEditCosts={(step) => {
              const found = findKnowYourCost(floors);
              if (!found) return;
              closeHandbook();
              go({
                screen: "workbook",
                level: found.floor.level,
                silverId: found.silver.id,
                bronzeId: found.bronze.id,
                index: found.taskIndex,
                costStep: step,
              });
            }}
            onBackToLift={() => {
              const level = handbook.level ?? currentLevel(progress, floors);
              // Back from the workbook opened on the corridor: the same corridor, button still there (no pop-in).
              const cue = handbook.openSilverId && view.screen === "corridor" && view.workbookCue ? { silverId: view.workbookCue.silverId, popIn: false } : undefined;
              go({ screen: "corridor", level, entering: false, ...(cue ? { workbookCue: cue } : {}) });
            }}
          />
        ) : (
          <Handbook
            entry="building"
            businessName={handbookBusinessName(progress, floors, tileName(ventureId) ?? ventureTitle)}
            floors={floors}
            progress={progress}
            iconVentureId={iconVentureId}
            setAnswer={setAnswer}
            onClose={closeHandbook}
            initialSheet={handbook.openSheet}
            initialSilverId={handbook.openSilverId}
            initialLevel={handbook.openLevel}
            initialTemplates={handbook.openTemplates}
            onEditCosts={(step) => {
              const found = findKnowYourCost(floors);
              if (!found) return;
              closeHandbook();
              go({
                screen: "workbook",
                level: found.floor.level,
                silverId: found.silver.id,
                bronzeId: found.bronze.id,
                index: found.taskIndex,
                costStep: step,
              });
            }}
            onBackToLift={() => {
              const level = handbook.level ?? currentLevel(progress, floors);
              const cue = handbook.openSilverId && view.screen === "corridor" && view.workbookCue ? { silverId: view.workbookCue.silverId, popIn: false } : undefined;
              go({ screen: "corridor", level, entering: false, ...(cue ? { workbookCue: cue } : {}) });
            }}
          />
        ))}
      </div>,
      view.screen === "workbook" || view.screen === "rooftop",
    )}
    {levelHoldScreen}
    {guestPrompt}
    </SurfaceCopyProvider>
  );
}
