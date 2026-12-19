// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDENTITY_ANSWER_KEY, launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import type { BusinessIdentityAnswer } from "@/lib/launchpad/content/identity";
import { fieldsAnswer, identityAnswerOf, selectionAnswer, selectionOf, type CompetitorAnswer, type CustomerAnswer, type OfferAnswer } from "@/lib/launchpad/content/answers";
import {
  handbookBusinessName,
  handbookGhost,
  handbookOpenIndex,
  handbookPages,
  handbookPagesForLevel,
  handbookScopePages,
  handbookTabs,
  handbookTabTarget,
  hasHandbook,
  isHandbookPageEditable,
  withShortcutSampleAnswers,
  workbookLandingLevel,
} from "@/lib/launchpad/venture-test/handbook";
import {
  EMPTY_VENTURE_TEST_PROGRESS,
  applyVentureTestShortcut,
  setProgressAnswer,
  type VentureTestProgress,
} from "@/lib/launchpad/venture-test/venture-test-progress";
import { Handbook } from "@/components/launchpad/venture/handbook/handbook";
import { PosterTemplatePage, WorkbookTemplatePage } from "@/components/launchpad/venture/handbook/handbook-page";
import { ProductHandbook } from "@/components/launchpad/venture/handbook/module2-handbook";
import { PricingSummarySheet } from "@/components/launchpad/venture/handbook/planning-sheets";
import { LaunchpadAnswersProvider } from "@/components/launchpad/venture/identity/answers-context";
import { SurfaceCopyProvider } from "@/components/launchpad/venture/surface-copy";
import { LAUNCHPAD_SURFACE_COPY } from "@/lib/launchpad/kits/own/dog-walking/surface-copy";
import type { LaunchpadLevelUpScreen } from "@/lib/launchpad/content/types";
import { activeArtFile } from "@/lib/launchpad/content/venture-labels";
import { LaunchpadHome, type InProgressVenture } from "@/components/launchpad/venture-test/launchpad-home";
import { GrowthPlanSheet } from "@/components/launchpad/venture/handbook/weekly-focus-sheet";
import { levelUpContent } from "@/lib/launchpad/kits/own/dog-walking/level-up";

afterEach(cleanup);

const FLOORS = launchpadTestVentureSeed("dog-walking").floors;
const SILVERS = FLOORS.flatMap((f) => f.silvers);

beforeEach(() => {
  window.localStorage.setItem("lp-venture-test:workbook-intro-seen", "1");
});

function through(silverId: string, base: VentureTestProgress = EMPTY_VENTURE_TEST_PROGRESS): VentureTestProgress {
  return applyVentureTestShortcut({ kind: "through-silver", silverId }, FLOORS, base)!.progress;
}
const ALL = applyVentureTestShortcut({ kind: "all", land: "building" }, FLOORS, EMPTY_VENTURE_TEST_PROGRESS)!.progress;

const IDENTITY: BusinessIdentityAnswer = {
  kind: "business-identity",
  version: 2,
  shape: "shield",
  color: "#1D3F9A",
  icon: "paw",
  name: "Happy Paws",
  font: "fredoka-semibold",
  nameColor: "logo",
};
// D26/D27: The Brand is Level 1's third section (l1-s3).
const WITH_IDENTITY = setProgressAnswer(through("l1-s3"), IDENTITY_ANSWER_KEY, IDENTITY);
/** Identity plus the L1 offer and the L2 answers the handbook sections read. */
const WITH_ANSWERS = [
  ["l1-offer", selectionAnswer(["dog-walking", "training"])],
  ["l2-sell", fieldsAnswer({ serviceDescription: "Short walks for small dogs", availability: "Weekday afternoons" })],
  ["l2-demand", fieldsAnswer({ numberAsked: 5, yesNo: "yes", specificInterest: "puppy walks" })],
] as const;
const FULL = WITH_ANSWERS.reduce<VentureTestProgress>((p, [k, a]) => setProgressAnswer(p, k, a), WITH_IDENTITY);
/** The same answers with Level 2 done too (its page is then the latest). */
const FULL_L2 = WITH_ANSWERS.reduce<VentureTestProgress>(
  (p, [k, a]) => setProgressAnswer(p, k, a),
  setProgressAnswer(through("l2-s1"), IDENTITY_ANSWER_KEY, IDENTITY),
);

describe("handbook pages", () => {
  it("has no pages (and no book button) until the first silver is done", () => {
    const firstTask = SILVERS[0]!.bronzes[0]!.tasks[0]!.id;
    const started = { ...EMPTY_VENTURE_TEST_PROGRESS, completedTaskIds: [firstTask] };
    expect(handbookPages(started, FLOORS)).toEqual([]);
    expect(hasHandbook(EMPTY_VENTURE_TEST_PROGRESS, FLOORS)).toBe(false);
    expect(hasHandbook(started, FLOORS)).toBe(false);
    expect(hasHandbook(through("l1-s1"), FLOORS)).toBe(true);
  });

  it("previews an empty floor as a read-only page and leaves a written floor's pages alone", () => {
    const preview = handbookPagesForLevel(EMPTY_VENTURE_TEST_PROGRESS, FLOORS, 3);
    expect(preview).toHaveLength(1);
    expect(preview[0]).toMatchObject({ level: 3, silver: { id: "l3-s1" }, kind: "placeholder", done: false });
    expect(isHandbookPageEditable("building", preview[0]!.done)).toBe(false);
    const written = handbookPagesForLevel(through("l1-s1"), FLOORS, 1);
    expect(written.some((page) => page.level === 1 && page.done)).toBe(true);
    expect(written.some((page) => page.done === false)).toBe(false);
    expect(isHandbookPageEditable("building", true)).toBe(true);
  });

  it("scopes a level to its own template pages, including an empty level", () => {
    const level1 = handbookScopePages(EMPTY_VENTURE_TEST_PROGRESS, FLOORS, 1).map((page) => page.sheet ?? (page.kind === "cover" ? "cover" : page.silver.id));
    expect(level1[0]).toBe("cover");
    expect(level1).toContain("l1-s1");
    expect(level1).toContain("l1-s2");
    expect(level1.some((id) => id.startsWith("l2"))).toBe(false);
    const level3 = handbookScopePages(EMPTY_VENTURE_TEST_PROGRESS, FLOORS, 3);
    expect(level3.every((page) => page.level === 3)).toBe(true);
    expect(level3.map((page) => page.sheet)).toEqual(["ready-a", "ready-b", "ready-c"]);
  });

  it("makes the cover, then one page per completed silver in building order, with no separate identity page", () => {
    const pages = handbookPages(through("l2-s1"), FLOORS);
    // Page 1 is the cover (logo, name, vision), then Define, Goals, then Level 2 (Cath, 5 Nov 5:35pm):
    // The Brand (l1-s3) has no page of its own; its answer feeds the cover only.
    expect(pages.map((p) => p.silver.id)).toEqual(["l1-s3", "l1-s1", "l1-s2", "l2-s1"]);
    expect(pages.map((p) => p.kind)).toEqual(["cover", "summary", "summary", "placeholder"]);
    expect(pages[1]!.bronzeTitles).toEqual(SILVERS[0]!.bronzes.map((b) => b.title));
    expect(pages.map((p) => p.number)).toEqual([1, 2, 3, 4]);
    expect(pages[0]).toMatchObject({ level: 1, kind: "cover" });
    expect(handbookPages(ALL, FLOORS).filter((p) => p.kind === "placeholder" && p.level === 1)).toEqual([]);
    expect(pages[3]).toMatchObject({ level: 2, floorName: FLOORS[1]!.name, silverNumber: 1, done: true });
  });

  it("opens on page 1, and the ghost is the next silver", () => {
    const pages = handbookPages(through("l1-s1"), FLOORS);
    expect(handbookOpenIndex(pages)).toBe(0);
    expect(handbookOpenIndex([])).toBe(0);
    expect(handbookGhost(through("l1-s1"), FLOORS)).toEqual({ level: 1, floorName: FLOORS[0]!.name, silverTitle: "Set your goals" });
    expect(handbookGhost(ALL, FLOORS)).toBeNull();
    const allPages = handbookPages(ALL, FLOORS);
    expect(allPages.some((p) => p.silver.id === "l3-s1" && p.sheet === "ready-a")).toBe(true);
    expect(allPages.some((p) => p.silver.id === "l3-s3" && p.sheet === "ready-c")).toBe(true);
  });

  it("is editable only from the building and only for a completed silver", () => {
    expect(isHandbookPageEditable("building", true)).toBe(true);
    expect(isHandbookPageEditable("building", false)).toBe(false);
    expect(isHandbookPageEditable("home", true)).toBe(false);
    expect(isHandbookPageEditable("home", false)).toBe(false);
  });
});

describe("workbook landing level", () => {
  const taskIds = (floors: typeof FLOORS, level: number) =>
    floors.filter((floor) => floor.level === level).flatMap((floor) => floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id))));

  it("opens on the highest reached level with workbook pages, and not on locked Growing", () => {
    expect(workbookLandingLevel(EMPTY_VENTURE_TEST_PROGRESS, FLOORS)).toBe(1);
    const throughBudgeting = {
      completedTaskIds: FLOORS.filter((floor) => floor.level < 7).flatMap((floor) => taskIds(FLOORS, floor.level)),
    };
    expect(workbookLandingLevel(throughBudgeting, FLOORS)).toBe(6);
    const onlyBudgeting = { completedTaskIds: taskIds(FLOORS, 6) };
    expect(workbookLandingLevel(onlyBudgeting, FLOORS)).toBe(6);
  });

  it("counts the test-route unlock as reaching Budgeting", () => {
    const previous = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = "preview";
    try {
      expect(workbookLandingLevel(EMPTY_VENTURE_TEST_PROGRESS, FLOORS)).toBe(6);
    } finally {
      if (previous == null) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = previous;
    }
  });
});

describe("handbook tabs", () => {
  const states = (p: VentureTestProgress) => handbookTabs(p, FLOORS).map((t) => t.state);
  it("marks earned floors navy, the current floor cyan, the rest unearned and untappable", () => {
    expect(states(EMPTY_VENTURE_TEST_PROGRESS)).toEqual(["current", "unearned", "unearned", "unearned", "unearned", "unearned", "unearned"]);
    // l1-s3 completes Level 1 (Brand); L2 becomes current.
    expect(states(through("l1-s3"))).toEqual(["earned", "current", "unearned", "unearned", "unearned", "unearned", "unearned"]);
    expect(states(ALL)).toEqual(["earned", "earned", "earned", "earned", "earned", "earned", "earned"]);
    const tabs = handbookTabs(through("l1-s3"), FLOORS);
    expect(tabs.map((t) => t.tappable)).toEqual([true, true, false, false, false, false, false]);
    expect(tabs.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("jumps to a floor's first page, or the latest page when that floor has none yet", () => {
    const pages = handbookPages(through("l2-s1"), FLOORS);
    // A floor tab opens its first silver page, not the cover.
    expect(handbookTabTarget(pages, 1)).toBe(1);
    expect(handbookTabTarget(pages, 2)).toBe(3);
    const l1Only = handbookPages(through("l1-s1"), FLOORS);
    expect(handbookTabTarget(l1Only, 2)).toBe(1);
  });
});

describe("shortcut sample answers (TEST-ONLY)", () => {
  it("?complete=l1-s3 and ?complete=all give a workbook with a cover and no separate identity page", () => {
    for (const p of [through("l1-s3"), ALL]) {
      const filled = withShortcutSampleAnswers(p, FLOORS, "dog-walking", "Dog walking");
      const pgs = handbookPages(filled, FLOORS);
      expect(pgs[0]!.kind).toBe("cover");
      expect(pgs.filter((pg) => pg.silver.id === "l1-s3")).toHaveLength(1);
      expect(filled.answers?.[IDENTITY_ANSWER_KEY]).toMatchObject({
        version: 2,
        name: "Dog walking",
        shape: "circle",
        color: "#3FB7DA",
        icon: "paw",
        font: "alfa-slab-one",
        nameColor: "logo",
      });
      expect(handbookBusinessName(filled, FLOORS, "x")).toBe("Dog walking");
    }
  });
  it("never overwrites saved picks, and adds nothing before the identity silver is done", () => {
    expect(withShortcutSampleAnswers(WITH_IDENTITY, FLOORS, "dog-walking", "X").answers?.[IDENTITY_ANSWER_KEY]).toEqual(IDENTITY);
    const beforeIdentity = withShortcutSampleAnswers(through("l1-s1"), FLOORS, "dog-walking", "X");
    expect(identityAnswerOf(beforeIdentity.answers, IDENTITY_ANSWER_KEY)).toBeUndefined();
    const saved = setProgressAnswer(through("l1-s1"), "l1-offer", selectionAnswer(["grooming"]));
    expect(selectionOf(withShortcutSampleAnswers(saved, FLOORS, "dog-walking", "X").answers, "l1-offer")?.selected).toEqual(["grooming"]);
  });

  it("fills sample capture answers for completed silvers only (multi: first two picks; every goal page)", () => {
    const defineOnly = withShortcutSampleAnswers(through("l1-s1"), FLOORS, "dog-walking", "X").answers ?? {};
    expect(selectionOf(defineOnly, "l1-offer")?.selected).toEqual(["dog-walking", "grooming"]);
    expect(defineOnly["l1-why"]).toMatchObject({ kind: "ranking", notApplicable: [] });
    // Goals live on l1-s2 (D30) — not filled until that silver is done.
    expect(defineOnly["l1-goal-make-money"]).toBeUndefined();
    const withGoals = withShortcutSampleAnswers(through("l1-s2"), FLOORS, "dog-walking", "X").answers ?? {};
    expect(withGoals["l1-goal-make-money"]).toMatchObject({ kind: "fields", values: { amount: 500, timeframeNumber: 6 } });
    expect(withGoals["l1-goal-other"]).toBeUndefined();
    expect(withGoals["l2-sell"]).toBeUndefined();
  });
});

function Harness({
  entry,
  initial,
  onSave,
  scopeLevel,
  onBack,
}: {
  entry: "home" | "building";
  initial: VentureTestProgress;
  onSave?: () => void;
  scopeLevel?: number;
  onBack?: () => void;
}) {
  const [progress, setProgress] = useState(initial);
  return (
    <Handbook
      entry={entry}
      businessName="Happy Paws"
      floors={FLOORS}
      progress={progress}
      iconVentureId="dog-walking"
      scopeLevel={scopeLevel}
      backLabel={scopeLevel == null ? undefined : "‹ Back to Launchpad"}
      onBackToLift={onBack}
      setAnswer={
        entry === "building"
          ? (key, a) => {
              onSave?.();
              setProgress((p) => setProgressAnswer(p, key, a));
            }
          : undefined
      }
      onClose={() => {}}
    />
  );
}

/** The workbook opens on page 1; step forward with Next page until this page shows. */
function turnTo(pageId: string) {
  for (let i = 0; i < 30; i++) {
    if (document.querySelector("[data-handbook-page]")?.getAttribute("data-handbook-page") === pageId) return;
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  }
  throw new Error(`page ${pageId} not reached`);
}
const shownPage = () => document.querySelector("[data-handbook-page]")!.getAttribute("data-handbook-page");
const activeDot = () => Array.from(document.querySelectorAll("[data-page-dots] > span")).findIndex((d) => d.className.includes("w-[18px]"));

const GOAL_SCREENS = FLOORS[0]!.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens)));
const goalField = (key: string, name: string) =>
  GOAL_SCREENS.flatMap((sc) => (sc.type === "goal-loop" ? sc.goals.map((g) => g.screen) : []))
    .flatMap((g) => (g.type === "short-text" && g.answerKey === key ? g.fields : []))
    .find((f) => f.name === name)!;
const SKILL_PREFILL = goalField("l1-goal-learn-new-skills", "skill").options![0]!.prefill!;

describe("workbook intro", () => {
  it("shows the context screen once, then opens the pages", () => {
    window.localStorage.removeItem("lp-venture-test:workbook-intro-seen");
    render(<Harness entry="building" initial={through("l1-s1")} />);
    expect(screen.getByRole("heading", { name: "Your workbook" })).toBeTruthy();
    expect(screen.getByText("As you build your business, every task you complete is saved here automatically.")).toBeTruthy();
    expect(document.querySelector("[data-screen-type='context']")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(window.localStorage.getItem("lp-venture-test:workbook-intro-seen")).toBe("1");
    expect(document.querySelector("[data-handbook-page]")).toBeTruthy();
    expect(screen.queryByText("As you build your business, every task you complete is saved here automatically.")).toBeNull();
  });
});

describe("<Handbook>", () => {
  it("opens on page 1; Next page and a left swipe move forward in order, Previous and a right swipe go back, the dots follow", () => {
    render(<Harness entry="home" initial={FULL} />);
    const order = ["cover", "l1-s1", "l1-s2"];
    expect(shownPage()).toBe("cover");
    expect(screen.getByText("Page 1")).toBeTruthy();
    expect(activeDot()).toBe(0);
    expect((screen.getByRole("button", { name: "Previous page" }) as HTMLButtonElement).disabled).toBe(true);
    for (let i = 1; i < order.length; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Next page" }));
      expect(shownPage()).toBe(order[i]);
      expect(activeDot()).toBe(i);
      expect(screen.getByText(`Page ${i + 1}`)).toBeTruthy();
    }
    // jsdom has no PointerEvent; a MouseEvent-based stand-in carries clientX for the swipe.
    if (!("PointerEvent" in window)) (window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = class extends MouseEvent {};
    const card = document.querySelector("[data-paper-card]")!;
    // Swipe right (finger moves right) goes back one page; swipe left goes forward.
    fireEvent.pointerDown(card, { clientX: 300 });
    fireEvent.pointerUp(card, { clientX: 380 });
    expect(shownPage()).toBe("l1-s1");
    expect(activeDot()).toBe(1);
    fireEvent.pointerDown(card, { clientX: 300 });
    fireEvent.pointerUp(card, { clientX: 200 });
    expect(shownPage()).toBe("l1-s2");
    expect(activeDot()).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(shownPage()).toBe("l1-s1");
  });

  it("from home: the cover is read-only, with an 80px logo, a smaller name and the vision once; no Edit, no font line, no Done chip on any page", () => {
    render(<Harness entry="home" initial={FULL} />);
    const dialog = screen.getByRole("dialog", { name: "My workbook" });
    expect(within(dialog).getByRole("heading", { name: "My workbook" })).toBeTruthy();
    expect(dialog.textContent).not.toMatch(/handbook/i);
    expect(within(dialog).getByText("Read only")).toBeTruthy();
    const page = dialog.querySelector("[data-handbook-page]")!;
    expect(page.getAttribute("data-handbook-page")).toBe("cover");
    expect(dialog.querySelectorAll("[data-edit-identity]")).toHaveLength(0);
    expect(within(dialog).getAllByText("Happy Paws").length).toBeGreaterThan(0);
    const mark = within(dialog).getByRole("img", { name: "Logo: shield, paw icon" });
    expect(mark.getAttribute("width")).toBe("48");
    const name = dialog.querySelector<HTMLElement>("[data-cover-name] [data-business-name]")!;
    expect(mark.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // 17px, or the chosen font's readability floor (Fredoka 19px), always under the 80px logo.
    expect(parseFloat(name.style.fontSize)).toBe(21);
    const vision = dialog.querySelector("[data-vision]")!;
    expect(name.compareDocumentPosition(vision) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(dialog).getByRole("heading", { name: "My Business Vision" })).toBeTruthy();
    expect(dialog.querySelector("[data-font-label]")).toBeNull();
    expect(dialog.textContent).not.toMatch(/Font:|Your identity/);
    expect(dialog.querySelectorAll("[data-sample]")).toHaveLength(0);
    expect(dialog.querySelectorAll("[data-paper-card]")).toHaveLength(1);
    expect(dialog.querySelectorAll("[data-washi]")).toHaveLength(0);
    expect(dialog.querySelectorAll("[data-paper-card] [data-spiral-binding]")).toHaveLength(1);
    const card = dialog.querySelector("[data-paper-card]")!;
    expect(card.className).toContain("left-[11px]");
    expect(card.className).toContain("right-[11px]");
    expect(card.className).not.toContain("right-[88px]");
    const floors = within(dialog).getByRole("navigation", { name: "Workbook floors" });
    expect(floors.className).toContain("grid-cols-8");
    expect(floors.className).toContain("w-[266px]");
    expect(within(floors).getByRole("button", { name: "Templates" })).toBeTruthy();
    expect(floors.getAttribute("data-workbook-chrome")).toBe("folder");
    expect(within(dialog).getByRole("button", { name: "Continue" })).toBeTruthy();
    const spiral = dialog.querySelector("[data-spiral-binding]")!;
    expect(spiral.className).toContain("left-1.5");
    expect(spiral.className).not.toContain("-left-");
    expect(dialog.querySelector("[data-what-we-sell]")).toBeNull();
    expect(within(dialog).queryByRole("heading", { name: "What we sell" })).toBeNull();
    expect(dialog.textContent).not.toMatch(/coming soon|NGA|XP/i);
    // Every page: no Done chip, and the vision shows only on the cover.
    for (let i = 0; i < 6; i++) {
      expect(dialog.querySelector("[data-done-chip]")).toBeNull();
      expect(dialog.querySelector("[data-what-we-sell]")).toBeNull();
      if (shownPage() === "l1-s1") {
        expect(within(dialog).getByRole("heading", { name: "What my business will offer" })).toBeTruthy();
        expect(within(dialog).getByRole("heading", { name: "My why" })).toBeTruthy();
        expect(within(dialog).getByRole("heading", { name: "My cause" })).toBeTruthy();
      }
      expect(dialog.querySelectorAll("[data-vision]").length).toBe(shownPage() === "cover" ? 1 : 0);
      expect(within(dialog).queryByText("Done")).toBeNull();
      const next = screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement;
      if (next.disabled) break;
      fireEvent.click(next);
    }
  });

  it("the cover shows the vision placeholder until Level 1 fills it", () => {
    render(<Harness entry="home" initial={WITH_IDENTITY} />);
    expect(shownPage()).toBe("cover");
    expect(document.querySelector("[data-vision]")!.getAttribute("data-vision-state")).toBe("empty");
    expect(screen.queryByRole("heading", { name: "What we sell" })).toBeNull();
  });

  it("shows the ghost of the next silver, named by its title, behind the last page", () => {
    render(<Harness entry="home" initial={WITH_IDENTITY} />);
    turnTo("l1-s2");
    const ghost = screen.getByRole("img", { name: "Next page, locked: The product and its buyers" });
    expect(ghost.textContent).toBe("Next: The product and its buyers");
    // The words silver, bronze and gold never reach the screen.
    expect(document.body.textContent).not.toMatch(/\b(silver|bronze|gold)\b/i);
  });

  it("tabs: earned and current floors are buttons, unearned ones are disabled; tapping L1 goes to page 1", () => {
    render(<Harness entry="home" initial={WITH_IDENTITY} />);
    const nav = screen.getByRole("navigation", { name: "Workbook floors" });
    expect(within(nav).getByRole("button", { name: "Level 1, Vision and Goals" }).getAttribute("data-tab-state")).toBe("earned");
    expect(within(nav).getByRole("button", { name: /Level 2/ }).getAttribute("data-tab-state")).toBe("current");
    const l3 = within(nav).getByRole("button", { name: /Level 3.*not earned yet/ }) as HTMLButtonElement;
    expect(l3.disabled).toBe(true);
    expect(l3.getAttribute("data-tab-state")).toBe("unearned");
    fireEvent.click(within(nav).getByRole("button", { name: "Level 1, Vision and Goals" }));
    expect(document.querySelector("[data-handbook-page]")!.getAttribute("data-handbook-page")).toBe("l1-s1");
  });

  it("rings the viewed floor's tab in orange whatever its state, and only that tab", () => {
    const ringed = () =>
      Array.from(document.querySelectorAll("nav[aria-label='Workbook floors'] button"))
        .filter((b) => b.className.includes("outline-[#FFA503]"))
        .map((b) => b.getAttribute("aria-label"));
    const tab = (name: RegExp) => within(screen.getByRole("navigation", { name: "Workbook floors" })).getByRole("button", { name });

    // Earned floor (L2) viewed on its page, which keeps its running page number.
    const { unmount } = render(<Harness entry="building" initial={FULL_L2} />);
    turnTo("l2-s1");
    expect(screen.getByText("Page 4")).toBeTruthy();
    expect(ringed()).toEqual(["Level 2, " + FLOORS[1]!.name]);
    const l2 = tab(/^Level 2/);
    // Product done, Pricing still open → floor stays current (D26 L2 has two silvers).
    expect(l2.getAttribute("data-tab-state")).toBe("current");
    expect(l2.hasAttribute("data-viewed")).toBe(true);
    expect(l2.getAttribute("aria-current")).toBe("true");
    expect(l2.className).toMatch(/\boutline-2\b/);
    expect(l2.className).toContain("h-[38px]");
    // Moving to L1 moves the ring.
    fireEvent.click(tab(/^Level 1/));
    expect(ringed()).toEqual(["Level 1, " + FLOORS[0]!.name]);
    expect(tab(/^Level 2/).hasAttribute("data-viewed")).toBe(false);
    unmount();

    // The page being viewed uses the folder tab (white, navy border) and the orange ring.
    render(<Harness entry="building" initial={through("l1-s1")} />);
    const current = tab(/^Level 1/);
    expect(current.getAttribute("data-tab-state")).toBe("current");
    expect(current.className).toContain("bg-white");
    expect(current.className).toContain("border-[#19347D]");
    expect(ringed()).toEqual(["Level 1, " + FLOORS[0]!.name]);
    // Locked tabs are not viewed, so they carry no ring.
    expect(tab(/^Level 2.*not earned yet/).className).not.toContain("outline-[#FFA503]");
  });

  it("summary pages show the sections from saved answers; read-only from home, pencils from the building (AC14: no wrap-ups)", () => {
    render(<Harness entry="home" initial={FULL_L2} />);
    turnTo("l2-s1");
    const home = document.querySelector("[data-handbook-page]") as HTMLElement;
    expect(home.querySelectorAll("[data-edit-identity], [data-edit-section], button")).toHaveLength(0);
    cleanup();
    render(<Harness entry="building" initial={FULL_L2} />);
    turnTo("l2-s1");
    const page = document.querySelector("[data-handbook-page]") as HTMLElement;
    expect(page.getAttribute("data-handbook-page")).toBe("l2-s1");
    expect(within(page).getByText("What I am selling")).toBeTruthy();
    expect(within(page).getByText("When and who might want it")).toBeTruthy();
    expect(within(page).queryByText("What I did")).toBeNull();
  });

  it("summary sections with no answer say so; placeholder floors list finished bronzes", () => {
    // Product summary with no L2 answers → "Not answered yet". Define alone is a placeholder (D30).
    render(<Harness entry="home" initial={through("l2-s1")} />);
    turnTo("l2-s1");
    const page = document.querySelector("[data-handbook-page]") as HTMLElement;
    expect(page.getAttribute("data-handbook-page")).toBe("l2-s1");
    expect(within(page).getByText("What I am selling")).toBeTruthy();
    expect(within(page).queryByText("What I did")).toBeNull();
    cleanup();
    render(<Harness entry="building" initial={ALL} />);
    fireEvent.click(within(screen.getByRole("navigation", { name: "Workbook floors" })).getByRole("button", { name: /^Level 3/ }));
    const l3 = document.querySelector("[data-handbook-page]") as HTMLElement;
    expect(l3.getAttribute("data-handbook-page")).toBe("ready-a");
    expect(within(l3).getByRole("heading", { name: "Getting Ready" })).toBeTruthy();
    expect(within(l3).queryByText("What I did")).toBeNull();
  });

  it("plays the saved goals back with no pencil or editor", () => {
    const goals = [
      ["l1-goal-make-money", fieldsAnswer({ amount: 200, currency: "USD", timeframeNumber: 8, timeframeUnit: "weeks", savingFor: "a bike" })],
      ["l1-goal-help-others", fieldsAnswer({ timeframeNumber: 6, customerCount: 5 })],
      ["l1-goal-learn-new-skills", fieldsAnswer({ skill: "talking-to-customers", achievement: SKILL_PREFILL, timeframeNumber: 6, timeframeUnit: "weeks" })],
    ] as const;
    const initial = goals.reduce<VentureTestProgress>((p, [k, a]) => setProgressAnswer(p, k, a), through("l1-s2"));
    render(<Harness entry="building" initial={initial} />);
    turnTo("l1-s2");
    const page = document.querySelector("[data-handbook-page]") as HTMLElement;
    expect(page.getAttribute("data-handbook-page")).toBe("l1-s2");
    expect(page.textContent).toContain("a bike");
    expect(page.textContent).toContain(SKILL_PREFILL);
    expect(page.querySelector("[data-pencil], [data-inline-editor], input, textarea")).toBeNull();
    expect(within(page).queryByRole("button")).toBeNull();
  });

  it("from the building: the cover plays back the logo and name with no editor", () => {
    render(<Harness entry="building" initial={WITH_IDENTITY} />);
    expect(shownPage()).toBe("cover");
    expect(document.querySelector("[data-handbook-page]")!.getAttribute("data-editable")).toBe("true");
    expect(screen.queryByText("Read only")).toBeNull();
    expect(screen.getAllByText("Happy Paws").length).toBeGreaterThan(0);
    expect(screen.getByRole("img", { name: "Logo: shield, paw icon" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Edit/ })).toBeNull();
    expect(document.querySelector("[data-edit-identity], [data-inline-editor], input, textarea")).toBeNull();
  });
});

describe("home level scope", () => {
  it("pages only within the level, shows template blanks, and Back is for Launchpad", () => {
    const onBack = vi.fn();
    render(<Harness entry="home" initial={EMPTY_VENTURE_TEST_PROGRESS} scopeLevel={1} onBack={onBack} />);
    const ids: string[] = [];
    for (let i = 0; i < 8; i++) {
      ids.push(document.querySelector("[data-handbook-page]")!.getAttribute("data-handbook-page")!);
      expect(document.body.textContent).not.toMatch(/Not answered yet/);
      const next = screen.queryByRole("button", { name: "Next page" }) as HTMLButtonElement | null;
      if (!next || next.disabled) break;
      fireEvent.click(next);
    }
    expect(ids[0]).toBe("cover");
    expect(ids).toContain("l1-s1");
    expect(ids.some((id) => id.startsWith("l2") || id.startsWith("ready"))).toBe(false);
    expect(document.querySelectorAll("[data-blank-slot]").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Level 2/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "‹ Back to Launchpad" }));
    expect(onBack).toHaveBeenCalled();
  });
});

describe("L7 weekly focus and the Templates tab", () => {
  it("replaces the Growing placeholder with the payload page and shows only the saved weeks", () => {
    const floors = structuredClone(FLOORS);
    const levelUp = floors[6]!.silvers[0]!.bronzes[0]!.tasks[0]!.screens[0]! as LaunchpadLevelUpScreen;
    levelUp.content.workbookPages = [{ id: "weekly-focus", title: "Focus this week", lead: "Tackle them all over the next three months." }];
    const progress = setProgressAnswer(ALL, "l7-improve", {
      kind: "level-up",
      version: 1,
      selected: [],
      picks: {},
      improvePlan: [
        { statementId: "feedback", week: 3 },
        { statementId: "confirmed", week: 1 },
      ],
      ideas: [],
      growPlans: [],
    });
    render(
      <Handbook
        entry="building"
        businessName="Happy Paws"
        floors={floors}
        progress={progress}
        iconVentureId="dog-walking"
        setAnswer={() => {}}
        onClose={() => {}}
        onBackToLift={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Level 7, Growing" }));
    const page = document.querySelector("[data-weekly-focus]") as HTMLElement;
    expect(within(page).getByRole("heading", { name: "Focus this week" })).toBeTruthy();
    expect(within(page).queryByRole("heading", { name: "My focus areas" })).toBeNull();
    expect(within(page).getByText("Tackle them all over the next three months.")).toBeTruthy();
    expect(within(page).getByText("Confirming each job with the customer beforehand")).toBeTruthy();
    expect(within(page).getByText("Asking every customer for feedback")).toBeTruthy();
    expect(within(page).queryByText("Week 1")).toBeNull();
    expect(within(page).queryByText("Week 2")).toBeNull();
    expect(within(page).queryByText("Week 3")).toBeNull();
    expect(within(page).queryByText("Week 4")).toBeNull();
    expect(page.querySelectorAll("[data-aqua-bullet]")).toHaveLength(2);
    expect(page.querySelector("[data-tick]")).toBeNull();
    expect(within(page).queryByRole("checkbox")).toBeNull();
  });

  it("shows the Templates tab on every page and opens the real template pages", () => {
    const copy = {
      ...LAUNCHPAD_SURFACE_COPY,
      templates: { ...LAUNCHPAD_SURFACE_COPY.templates, label: "Patterns", title: "Patterns" },
    };
    render(
      <SurfaceCopyProvider value={copy as typeof LAUNCHPAD_SURFACE_COPY}>
        <Harness entry="home" initial={WITH_IDENTITY} />
      </SurfaceCopyProvider>,
    );
    const nav = screen.getByRole("navigation", { name: "Workbook floors" });
    const tab = within(nav).getByRole("button", { name: "Patterns" });
    expect(tab.querySelector("svg")?.getAttribute("width")).toBe("16");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(within(screen.getByRole("navigation", { name: "Workbook floors" })).getByRole("button", { name: "Patterns" })).toBeTruthy();
    fireEvent.click(tab);
    expect(screen.getByRole("heading", { name: "Taking a customer order" })).toBeTruthy();
    expect(screen.queryByText("Templates coming soon.")).toBeNull();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect((screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement).disabled).toBe(false);
    expect(tab.getAttribute("aria-current")).toBe("true");
  });

  it("pages the payload templates and keeps a write-in on the learner", () => {
    const copy = {
      ...LAUNCHPAD_SURFACE_COPY,
      templates: {
        ...LAUNCHPAD_SURFACE_COPY.templates,
        poster: undefined,
        pages: LAUNCHPAD_SURFACE_COPY.templates.pages
          .filter((page) => page.kind !== "poster" && page.id !== "business-card")
          .map((page, index) =>
            index === 0
              ? { ...page, title: "Order sheet", fields: (page.fields ?? []).map((field) => (field.id === "name" ? { ...field, label: "Owner name" } : field)) }
              : page,
          ),
      },
    };
    const { unmount } = render(
      <SurfaceCopyProvider value={copy as unknown as typeof LAUNCHPAD_SURFACE_COPY}>
        <Harness entry="building" initial={WITH_IDENTITY} />
      </SurfaceCopyProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Templates" }));
    const sheet = document.querySelector("[data-workbook-templates]") as HTMLElement;
    expect(within(sheet).getByRole("heading", { name: "Order sheet" })).toBeTruthy();
    expect(within(sheet).queryByRole("heading", { name: "Taking a customer order" })).toBeNull();
    expect(within(sheet).getByText("Owner name")).toBeTruthy();
    expect(within(sheet).queryByRole("textbox")).toBeNull();
    expect(sheet.querySelectorAll("[data-template-line]").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("heading", { name: "Wrap-up" })).toBeTruthy();
    expect(screen.getByText("Things to know about the dog")).toBeTruthy();
    expect(screen.getByText("Cost")).toBeTruthy();
    expect(document.querySelector("[data-template-page]")?.getAttribute("data-template-page")).toBe("taking-order-2");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("heading", { name: "My order booking form" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Job 1" })).toBeTruthy();
    const ticks = document.querySelector("[data-template-ticks]") as HTMLElement;
    expect(ticks.className).toContain("flex-col");
    expect(within(ticks).getByText("Reminder set?")).toBeTruthy();
    expect(within(ticks).queryByRole("checkbox")).toBeNull();
    expect(ticks.querySelectorAll("input")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("heading", { name: "My order tracker" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(screen.getByText("Owner name")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect((screen.getByRole("button", { name: "Previous page" }) as HTMLButtonElement).disabled).toBe(true);
    unmount();
    render(<Harness entry="home" initial={WITH_IDENTITY} />);
    fireEvent.click(screen.getByRole("button", { name: "Templates" }));
    expect(screen.getByRole("heading", { name: "Taking a customer order" })).toBeTruthy();
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("plays the order-form intros from the payload, and a payload edit replaces them", () => {
    const booking = LAUNCHPAD_SURFACE_COPY.templates.pages.find((page) => page.id === "booking-form");
    const taking = LAUNCHPAD_SURFACE_COPY.templates.pages.find((page) => page.id === "taking-order-1");
    expect(taking?.lead).toBe("What you need to look after the dog, and how to reach the owner:");
    expect(taking?.subhead).toBe("Information you'll collect from the owner");
    expect(booking?.intro).toBe("These are the details to collect for each order.");
    expect(booking?.tip).toBe("Here's a table you can use. Put each order on its own row.");
    const { unmount } = render(<WorkbookTemplatePage page={{ ...booking!, intro: "Edited order intro." }} />);
    expect(screen.getByText("Edited order intro.")).toBeTruthy();
    expect(screen.queryByText("These are the details to collect for each order.")).toBeNull();
    unmount();
    render(<WorkbookTemplatePage page={taking!} />);
    expect(screen.getByText("What you need to look after the dog, and how to reach the owner:")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Information you'll collect from the owner" })).toBeTruthy();
  });

  it("shows a payload edit of the draft poster and takes the blank PDF links from the payload", () => {
    const poster = {
      ...LAUNCHPAD_SURFACE_COPY.templates.poster,
      heading: "Your poster draft",
      blankLink: "Here's a blank one you can print and pin up.",
      openA4: "Open the A4 file",
      downloadA4: "Save the A4 file",
      a4Url: "https://files.example/posters/blank-poster-A4.pdf",
      a4Download: "https://files.example/posters/blank-poster-A4.pdf?download=blank-poster-A4.pdf",
      letterUrl: "https://files.example/posters/blank-poster-Letter.pdf",
      letterDownload: "https://files.example/posters/blank-poster-Letter.pdf?download=blank-poster-Letter.pdf",
    };
    const copy = {
      ...LAUNCHPAD_SURFACE_COPY,
      templates: { ...LAUNCHPAD_SURFACE_COPY.templates, poster },
    };
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.blankLink).toBe("Here's a blank one you can print, fill in and hang up.");
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.heading).toBe("Here's your draft poster");
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.openA4).toBe("Open A4");
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.openLetter).toBe("Open Letter");
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.viewerClose).toBe("Close");
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.viewerPrint).toBe("Print");
    render(
      <SurfaceCopyProvider value={copy as unknown as typeof LAUNCHPAD_SURFACE_COPY}>
        <Harness entry="building" initial={WITH_IDENTITY} />
      </SurfaceCopyProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Templates" }));
    for (let step = 0; step < 6 && !screen.queryByRole("heading", { name: "Your poster draft" }); step += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    }
    expect(screen.getByRole("heading", { name: "Your poster draft" })).toBeTruthy();
    expect(screen.getByText(/^Page \d+$/)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Here's your draft poster" })).toBeNull();
    const preview = document.querySelector("[data-draft-poster]") as HTMLImageElement | null;
    expect(preview?.getAttribute("width")).toBe("290");
    expect(preview?.getAttribute("src")).toBe(activeArtFile("poster-draft", poster.draftSrc));
    expect(preview?.getAttribute("src")).not.toBe("");
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: poster.blankLink }));
    const frame = document.querySelector("[data-poster-frame]") as HTMLIFrameElement;
    expect(frame.getAttribute("src")).toBe(activeArtFile("poster-a4", poster.a4Url));
    fireEvent.click(screen.getByRole("button", { name: poster.openLetter }));
    expect(frame.getAttribute("src")).toBe(activeArtFile("poster-letter", poster.letterUrl));
    fireEvent.click(screen.getByRole("button", { name: poster.viewerClose }));
    expect(document.querySelector("[data-poster-viewer]")).toBeNull();
    expect(screen.getByRole("heading", { name: "Your poster draft" })).toBeTruthy();
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.a4Url).toBe("/launchpad/placeholders/blank-poster-A4-art-tbc.pdf");
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.letterUrl).toBe("/launchpad/placeholders/blank-poster-Letter-art-tbc.pdf");
    expect(LAUNCHPAD_SURFACE_COPY.templates.poster.a4Download).toBe("/launchpad/placeholders/blank-poster-A4-art-tbc.pdf?download=blank-poster-A4.pdf");
    cleanup();
    const edited = "/launchpad/posters/payload-edit.png";
    render(<PosterTemplatePage poster={{ ...poster, draftSrc: edited }} />);
    expect(document.querySelector("[data-draft-poster]")?.getAttribute("src")).toBe(edited);
    cleanup();
    render(<PosterTemplatePage poster={{ ...poster, draftSrc: "" }} />);
    expect(document.querySelector("[data-draft-poster]")).toBeNull();
    expect(document.body.innerHTML).not.toContain('src=""');
  });
});

describe("practice run playback", () => {
  it("joins the chosen services with the payload word", () => {
    const progress = withShortcutSampleAnswers(through("l3-s3"), FLOORS, "dog-walking", "Happy Paws");
    render(<Harness entry="building" initial={progress} />);
    turnTo("ready-c");
    expect(screen.getByText(/dog walking and grooming/)).toBeTruthy();
  });
});

describe("L4 My order system workbook page", () => {
  it("plays the saved picks back and a payload edit changes one line", () => {
    const floors = structuredClone(FLOORS);
    const order = floors.find((floor) => floor.level === 4)!.silvers.find((silver) => silver.id === "l4-s2")!;
    const spec = order.bronzes[0]!.tasks[0]!.screens[0]!;
    if (spec.type !== "sales" || !spec.order) throw new Error("order screen missing");
    const original = spec.order.repeatLine;
    spec.order.repeatLine = "A regular job stays on the list.";
    const progress = setProgressAnswer(through("l4-s2"), "order_system", {
      kind: "order-system",
      version: 1,
      tracker: "calendar",
      reminder: "night-before",
    });
    render(
      <Handbook
        entry="building"
        businessName="Happy Paws"
        floors={floors}
        progress={progress}
        iconVentureId="dog-walking"
        setAnswer={() => {}}
        onClose={() => {}}
        initialSheet="order-system"
      />,
    );
    expect(screen.getByRole("heading", { name: spec.order.workbookTitle })).toBeTruthy();
    expect(screen.getByText("A regular job stays on the list.")).toBeTruthy();
    expect(screen.queryByText(original)).toBeNull();
    expect(screen.getByText("My calendar").className).toContain("text-[#0CC1E0]");
    expect(screen.getByText("the night before").className).toContain("text-[#0CC1E0]");
    expect(screen.getByText(spec.order.checkPick).className).toContain("text-[#0CC1E0]");
    expect(screen.getByText(spec.order.templateStrong).className).toContain("text-[#0CC1E0]");
    expect(document.querySelector("[data-scribble-large='calendar']")).toBeTruthy();
    expect(screen.getByText(/^Page \d+$/)).toBeTruthy();
    expect(document.querySelector("[data-order-workbook]")?.textContent).not.toMatch(/best choice/);
  });
});

describe("order tracker after Level 4", () => {
  it("adds the tracker once Level 4's first silver is done and keeps a single page after Do the job", () => {
    const early = applyVentureTestShortcut({ kind: "through-silver", silverId: "l4-s1" }, FLOORS, EMPTY_VENTURE_TEST_PROGRESS);
    if (!early) throw new Error("shortcut missing");
    const opened = handbookPages(early.progress, FLOORS).filter((page) => page.sheet === "order-tracker");
    expect(opened).toHaveLength(1);
    expect(opened[0]?.silver.id).toBe("l5-s2");
    const job = applyVentureTestShortcut({ kind: "through-silver", silverId: "l5-s2" }, FLOORS, EMPTY_VENTURE_TEST_PROGRESS);
    if (!job) throw new Error("shortcut missing");
    const sheets = handbookPages(job.progress, FLOORS).filter((page) => page.level === 5).map((page) => page.sheet);
    expect(sheets).toEqual(["ready-before", "ready-after", "order-tracker"]);
    expect(handbookPages(job.progress, FLOORS).filter((page) => page.sheet === "order-tracker")).toHaveLength(1);
  });
});

describe("L5 delivery workbook", () => {
  it("plays the three pages back and a payload edit changes the title", () => {
    const floors = structuredClone(FLOORS);
    const ready = floors.find((floor) => floor.level === 5)!.silvers.find((silver) => silver.id === "l5-s2")!;
    const spec = ready.bronzes[0]!.tasks[0]!.screens[0]!;
    if (spec.type !== "delivery") throw new Error("delivery screen missing");
    const original = spec.playbackTitle;
    spec.playbackTitle = "Before the job";
    const progress = withShortcutSampleAnswers(through("l5-s3"), floors, "dog-walking", "Happy Paws");
    const sheets = handbookPages(progress, floors).filter((page) => page.level === 5).map((page) => page.sheet);
    expect(sheets).toEqual(["ready-before", "ready-after", "order-tracker", "job-record"]);
    render(
      <Handbook
        entry="building"
        businessName="Happy Paws"
        floors={floors}
        progress={progress}
        iconVentureId="dog-walking"
        setAnswer={() => {}}
        onClose={() => {}}
        initialSheet="ready-before"
      />,
    );
    expect(screen.getByRole("heading", { name: "Before the job" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: original })).toBeNull();
    expect(screen.getByText("text").className).toContain("text-[#0CC1E0]");
    expect(screen.getByText(/Water bottle and fold-up bowl/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    const after = document.querySelector("[data-delivery-workbook='ready-after']");
    expect(after?.textContent).toContain("I will ask for feedback in person.");
    expect(after?.textContent).not.toContain("by in person");
    expect(after?.textContent).toContain("I will ask, 'How did it go?'");
    expect(after?.textContent).not.toContain("I will ask How did it go?");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    const tracker = document.querySelector("[data-order-tracker]");
    expect(tracker).toBeTruthy();
    expect(screen.getByRole("heading", { name: "My order tracker" })).toBeTruthy();
    expect(tracker?.textContent).toContain("These are the details to collect for each order.");
    expect(tracker?.textContent).not.toContain("Here's a table you can use. Put each order on its own row.");
    expect(tracker?.querySelector("table")).toBeNull();
    expect(tracker?.querySelector("[data-learner-rows]")).toBeNull();
    expect(tracker?.querySelector("[data-tracker-add]")).toBeNull();
    expect(tracker?.querySelector("[data-example-label]")).toBeNull();
    expect(tracker?.querySelector("[data-draft-poster]")?.getAttribute("width")).toBe("290");
    expect(tracker?.querySelectorAll("[data-mini-identity]").length).toBe(0);
    expect(tracker?.closest("[data-handbook-page]")?.querySelectorAll("[data-mini-identity]").length).toBeLessThanOrEqual(1);
  });

  it("keeps stored tracker rows off the page and opens the blank PDF from the payload link", () => {
    const progress = withShortcutSampleAnswers(through("l5-s3"), FLOORS, "dog-walking", "Happy Paws");
    const saved = setProgressAnswer(progress, "order_tracker", {
      kind: "order-tracker",
      version: 1,
      rows: [{ id: "row-1", values: { customer: "Riley", price: "$15" }, ticks: { paid: "yes" } }],
    });
    render(
      <Handbook
        entry="building"
        businessName="Happy Paws"
        floors={FLOORS}
        progress={saved}
        iconVentureId="dog-walking"
        setAnswer={() => {}}
        onClose={() => {}}
        initialSheet="order-tracker"
      />,
    );
    expect(screen.queryByDisplayValue("Riley")).toBeNull();
    expect(screen.queryByText("Example")).toBeNull();
    expect(screen.queryByRole("button", { name: "Add a row" })).toBeNull();
    const print = LAUNCHPAD_SURFACE_COPY.templates.orderTracker;
    fireEvent.click(screen.getByRole("button", { name: print.blankLink }));
    const frame = document.querySelector("[data-poster-frame]") as HTMLIFrameElement;
    expect(frame.getAttribute("src")).toBe(activeArtFile("tracker-a4", print.a4Url));
    fireEvent.click(screen.getByRole("button", { name: print.openLetter }));
    expect(frame.getAttribute("src")).toBe(activeArtFile("tracker-letter", print.letterUrl));
    fireEvent.click(screen.getByRole("button", { name: print.viewerClose }));
    expect(document.querySelector("[data-poster-viewer]")).toBeNull();
    expect(screen.getByRole("heading", { name: "My order tracker" })).toBeTruthy();
    expect(saved.answers?.order_tracker).toMatchObject({ kind: "order-tracker", rows: [{ id: "row-1" }] });
  });

  it("shows a payload edit of the tracker print link", () => {
    const copy = {
      ...LAUNCHPAD_SURFACE_COPY,
      templates: {
        ...LAUNCHPAD_SURFACE_COPY.templates,
        orderTracker: { ...LAUNCHPAD_SURFACE_COPY.templates.orderTracker, blankLink: "A payload tracker link." },
      },
    } as unknown as typeof LAUNCHPAD_SURFACE_COPY;
    const progress = withShortcutSampleAnswers(through("l5-s3"), FLOORS, "dog-walking", "Happy Paws");
    render(
      <SurfaceCopyProvider value={copy}>
        <Handbook
          entry="building"
          businessName="Happy Paws"
          floors={FLOORS}
          progress={progress}
          iconVentureId="dog-walking"
          setAnswer={() => {}}
          onClose={() => {}}
          initialSheet="order-tracker"
        />
      </SurfaceCopyProvider>,
    );
    expect(screen.getByRole("button", { name: "A payload tracker link." })).toBeTruthy();
    expect(screen.queryByRole("button", { name: LAUNCHPAD_SURFACE_COPY.templates.orderTracker.blankLink })).toBeNull();
  });
});

describe("L2 playback extras and L7 workbook pages", () => {
  const offer = {
    kind: "offer" as const,
    version: 1 as const,
    offerings: [{ serviceId: "dog-walking", packages: ["30-minute-walk"], packagesExtra: "Puppy visits", addons: ["photo-updates"], addonsExtra: "Rain coat" }],
    availability: ["weekday_morning", "weekday_afternoon", "weekend_morning"],
    availabilityExtra: "Saturdays 3 to 5pm",
  };
  const customer = { kind: "customer" as const, version: 1 as const, numberAsked: 3, yesNo: "yes" as const, interests: ["30-minute-walk"], interestExtra: "puppies", times: ["weekday_afternoon"], timesExtra: "After dinner" };
  const competitor = {
    kind: "competitor" as const,
    version: 1 as const,
    walkersChecked: 2,
    jobComparedId: "dog-walking",
    jobComparedExtra: "Park walks",
    priceLow: 10,
    priceHigh: 20,
    addons: ["photo-of-the-dog-after-every-walk"],
    addonsExtra: "Water bowl",
    doDifferently: "walk-one-dog-at-a-time",
    doDifferentlyExtra: "Send a photo",
  };

  function renderPlayback(
    andWord: string = LAUNCHPAD_SURFACE_COPY.list.and,
    answers: { offer: OfferAnswer; customer: CustomerAnswer; competitor: CompetitorAnswer } = { offer, customer, competitor },
  ) {
    const copy = { ...LAUNCHPAD_SURFACE_COPY, list: { ...LAUNCHPAD_SURFACE_COPY.list, and: andWord } };
    render(
      <SurfaceCopyProvider value={copy as typeof LAUNCHPAD_SURFACE_COPY}>
        <LaunchpadAnswersProvider value={{
          iconVentureId: "dog-walking",
          answers: { "l1-offer": selectionAnswer(["dog-walking"]), "l2-offer": answers.offer, "l2-customers": answers.customer, "l2-competitors": answers.competitor },
          setAnswer: () => {},
          floors: FLOORS,
        }}>
          <ProductHandbook />
          <PricingSummarySheet />
        </LaunchpadAnswersProvider>
      </SurfaceCopyProvider>,
    );
  }

  it("appends typed extras to the existing sentences, and a payload join word shows", () => {
    renderPlayback("plus");
    const selling = document.querySelector("[data-selling-line]")!;
    expect(selling.textContent).toContain("30-minute walk plus Puppy visits");
    expect(selling.textContent).toContain("photo updates plus rain coat");
    expect(selling.textContent).not.toContain(LAUNCHPAD_SURFACE_COPY.offer.packagesExtraLine);
    expect(document.querySelector("[data-when-line]")?.textContent).toBe("weekday mornings and afternoons, weekend mornings, plus saturdays 3 to 5pm.");
    const who = document.querySelector("[data-who-line]")!;
    expect(who.textContent).toContain("30-minute walk plus puppies");
    expect(who.textContent).toContain("weekday afternoons plus after dinner");
    expect(who.textContent).not.toContain(LAUNCHPAD_SURFACE_COPY.offer.timesExtraLine);
    expect(document.querySelector("[data-often-include]")?.textContent).toContain("photo of the dog after every walk plus water bowl");
    expect(document.querySelector("[data-could-differently]")?.textContent).toContain("walk one dog at a time plus send a photo");
    const compared = document.querySelector("[data-job-compared]")!;
    expect(compared.textContent).toContain("Dog walking plus park walks");
    expect(compared.querySelector("[data-chosen-value]")?.textContent).toBe("park walks");
    expect(document.querySelector("[data-packages-extra], [data-times-extra], [data-availability-extra], [data-competitor-extras]")).toBeNull();
    expect(document.querySelector("[data-module2-handbook] input, [data-module2-handbook] textarea, [data-module2-handbook] button")).toBeNull();
  });

  it("leaves the When sentence unchanged when nothing is typed", () => {
    renderPlayback(LAUNCHPAD_SURFACE_COPY.list.and, {
      offer: {
        ...offer,
        availabilityExtra: undefined,
        offerings: [{ serviceId: "dog-walking", packages: ["30-minute-walk"], addons: ["photo-updates"] }],
      },
      customer: { ...customer, interestExtra: undefined, timesExtra: undefined },
      competitor: { ...competitor, jobComparedExtra: undefined, addonsExtra: undefined, doDifferentlyExtra: undefined },
    });
    expect(document.querySelector("[data-when-line]")?.textContent).toBe("weekday mornings and afternoons, and weekend mornings.");
    expect(document.querySelector("[data-selling-line]")?.textContent).toBe("30-minute walk with photo updates.");
    expect(document.querySelector("[data-who-line]")?.textContent).toContain("30-minute walk.");
    expect(document.querySelector("[data-who-line]")?.textContent).toContain("weekday afternoons.");
    expect(document.querySelector("[data-who-line]")?.textContent).not.toContain("After dinner");
    expect(document.querySelector("[data-often-include]")?.textContent).toContain("photo of the dog after every walk.");
    expect(document.querySelector("[data-often-include]")?.textContent).not.toContain("Water bowl");
    expect(document.querySelector("[data-job-compared]")?.textContent).toBe("Job compared: Dog walking");
  });

  it("plays Reflect before the weekly focus and Grow after it, and a payload title edit shows", () => {
    const floors = structuredClone(FLOORS);
    for (const bronze of floors[6]!.silvers[0]!.bronzes) {
      const spec = bronze.tasks[0]!.screens[0]!;
      if (spec.type !== "level-up") continue;
      const growth = spec.content.workbookPages?.find((page) => page.id === "growth-plan");
      if (growth) growth.title = "How I will grow";
    }
    const progress = withShortcutSampleAnswers(through("l7-s1"), floors, "dog-walking", "Happy Paws");
    const sheets = handbookPages(progress, floors).filter((page) => page.level === 7).map((page) => page.sheet);
    expect(sheets).toEqual(["what-went-well", "weekly-focus", "growth-plan"]);
    render(
      <Handbook
        entry="building"
        businessName="Happy Paws"
        floors={floors}
        progress={progress}
        iconVentureId="dog-walking"
        setAnswer={() => {}}
        onClose={() => {}}
        initialSheet="what-went-well"
      />,
    );
    expect(screen.getByRole("heading", { name: "What went well" })).toBeTruthy();
    expect(screen.getByText("Using more than one way to get my name out")).toBeTruthy();
    expect(document.querySelector("[data-heart-doodle]")?.className).toContain("left-0");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("heading", { name: "My focus areas" })).toBeTruthy();
    expect(screen.getByText("Work on them all over the next three months.")).toBeTruthy();
    expect(screen.getByText("Using more than one way to get my name out")).toBeTruthy();
    expect(screen.queryByText("Week 1")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("heading", { name: "How I will grow" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "My growth plan" })).toBeNull();
    expect(screen.getByText("Start a referral program")).toBeTruthy();
    expect(screen.getByText("2").className).toContain("font-semibold");
    expect(screen.getByText("this week")).toBeTruthy();
  });
});

describe("workbook playback only", () => {
  function paperOffenders(label: string) {
    const paper = document.querySelector("[data-paper-scroll]");
    expect(paper, label).toBeTruthy();
    const inputs = [...paper!.querySelectorAll("input, textarea, [contenteditable='true']")];
    const buttons = [...paper!.querySelectorAll("button")].filter(
      (btn) => !btn.hasAttribute("data-poster-open") && !btn.closest("[data-poster-viewer]"),
    );
    expect(inputs, label).toHaveLength(0);
    expect(buttons.map((btn) => (btn.getAttribute("aria-label") || btn.textContent || "").replace(/\s+/g, " ").trim()), label).toEqual([]);
    if (label === "budget-split") expect(paper!.querySelector("#budget-earned"), label).toBeNull();
  }

  it("renders no input, textarea, or editor button on any page, including Templates and My order tracker", () => {
    const progress = withShortcutSampleAnswers(ALL, FLOORS, "dog-walking", "Happy Paws");
    render(<Harness entry="building" initial={progress} />);
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const id = document.querySelector("[data-handbook-page]")?.getAttribute("data-handbook-page") ?? "missing";
      seen.add(id);
      paperOffenders(id);
      const next = screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement;
      if (next.disabled) break;
      fireEvent.click(next);
    }
    expect(seen.has("cover")).toBe(true);
    expect(seen.has("what-went-well")).toBe(true);
    expect(seen.has("growth-plan")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Templates" }));
    let openedPoster = false;
    for (let i = 0; i < 8; i++) {
      const id = document.querySelector("[data-template-page]")?.getAttribute("data-template-page") ?? "templates";
      paperOffenders(id);
      const poster = document.querySelector("[data-poster-open]");
      if (poster && !openedPoster) {
        fireEvent.click(poster);
        expect(document.querySelector("[data-poster-viewer]")).toBeTruthy();
        paperOffenders("poster-viewer");
        expect(screen.getByRole("button", { name: LAUNCHPAD_SURFACE_COPY.templates.poster.viewerPrint })).toBeTruthy();
        expect(screen.getByRole("button", { name: LAUNCHPAD_SURFACE_COPY.templates.poster.viewerClose })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: LAUNCHPAD_SURFACE_COPY.templates.poster.viewerClose }));
        openedPoster = true;
      }
      const next = screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement;
      if (next.disabled) break;
      fireEvent.click(next);
    }
    expect(openedPoster).toBe(true);
  });
});

describe("template and L4 workbook placement", () => {
  it("orders the Templates tab by when a learner reaches each page", () => {
    const pages = LAUNCHPAD_SURFACE_COPY.templates.pages;
    const posterAt = pages.findIndex((page) => page.kind === "poster");
    expect(pages.map((page) => page.title)).toEqual([
      "Taking a customer order",
      "Customer booking",
      "Here's your draft poster",
      "Business card",
      "My order booking form",
      "My order tracker",
    ]);
    expect(posterAt).toBe(2);
    expect(pages.slice(0, posterAt).every((page) => page.kind !== "poster")).toBe(true);
    render(<Harness entry="building" initial={through("l1-s1")} />);
    fireEvent.click(screen.getByRole("button", { name: "Templates" }));
    for (const title of pages.map((page) => (page.kind === "poster" ? LAUNCHPAD_SURFACE_COPY.templates.poster.heading : page.title))) {
      expect(screen.getByRole("heading", { name: title })).toBeTruthy();
      if (title !== "My order tracker") fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    }
    expect(screen.queryByRole("heading", { name: "My order system" })).toBeNull();
  });

  it("?complete=all gives the six sales pages in order and no What I did page", () => {
    const done = applyVentureTestShortcut({ kind: "all", land: "building" }, FLOORS, EMPTY_VENTURE_TEST_PROGRESS)!.progress;
    const progress = withShortcutSampleAnswers(done, FLOORS, "dog-walking", "Happy Paws");
    const l4 = handbookPages(progress, FLOORS).filter((page) => page.silver.id === "l4-s1");
    const sales = l4.map((page) => page.sheet);
    expect(sales[0]).toBe("sales-where");
    expect(sales.at(-1)).toBe("sales-tell");
    expect(sales.slice(1, -1).every((sheet, index) => sheet === `sales-market-${index + 1}`)).toBe(true);
    expect(sales.filter((sheet) => sheet?.startsWith("sales-market-")).length).toBeGreaterThan(0);
    expect(l4.some((page) => page.kind === "placeholder")).toBe(false);
    const level5 = applyVentureTestShortcut({ kind: "level", level: 5 }, FLOORS, EMPTY_VENTURE_TEST_PROGRESS)!.progress;
    const fromLevel = handbookPages(withShortcutSampleAnswers(level5, FLOORS, "dog-walking", "Happy Paws"), FLOORS)
      .filter((page) => page.silver.id === "l4-s1")
      .map((page) => page.sheet);
    expect(fromLevel).toEqual(sales);
    render(<Harness entry="building" initial={progress} />);
    turnTo("sales-where");
    expect(screen.getByText("Where I'll use my channels")).toBeTruthy();
    expect(screen.queryByText("What I did")).toBeNull();
    turnTo("sales-tell");
    expect(screen.getByText("How I'll tell people about it")).toBeTruthy();
    expect(screen.queryByText("What I did")).toBeNull();
  });

  it("never overwrites a real sales answer", () => {
    const saved = {
      kind: "sales-channels" as const,
      version: 1 as const,
      selected: ["cards"],
      where: { cards: ["work"] },
    };
    const base = setProgressAnswer(through("l4-s1"), "sales_channels", saved);
    const filled = withShortcutSampleAnswers(base, FLOORS, "dog-walking", "Happy Paws");
    expect(filled.answers?.sales_channels).toEqual(saved);
    expect(filled.answers?.marketing_materials).toMatchObject({ kind: "marketing-materials" });
    expect(filled.answers?.tell_people).toMatchObject({ kind: "tell-people" });
    const again = withShortcutSampleAnswers(filled, FLOORS, "dog-walking", "Happy Paws");
    expect(again.answers?.sales_channels).toEqual(saved);
    expect(again.answers?.marketing_materials).toEqual(filled.answers?.marketing_materials);
    expect(again.answers?.tell_people).toEqual(filled.answers?.tell_people);
  });

  it("puts My order system on the L4 tab after the marketing pages", () => {
    const progress = setProgressAnswer(
      setProgressAnswer(through("l4-s2"), "sales_channels", {
        kind: "sales-channels",
        version: 1,
        selected: ["cards"],
        where: { cards: ["cafe"] },
      }),
      "order_system",
      { kind: "order-system", version: 1, tracker: "calendar", reminder: "night-before" },
    );
    const sheets = handbookPages(progress, FLOORS).filter((page) => page.level === 4).map((page) => page.sheet);
    const market = sheets.findIndex((sheet) => sheet?.startsWith("sales-market"));
    const order = sheets.indexOf("order-system");
    expect(market).toBeGreaterThanOrEqual(0);
    expect(order).toBeGreaterThan(market);
  });
});

describe("My growth plan check-in dates", () => {
  const content = levelUpContent();
  function renderPlan(ideas: string[], growPlans: { idea: string; options: string[]; when: string; successCount: number; checkIn: string; checkInDate: string }[]) {
    render(
      <LaunchpadAnswersProvider value={{
        iconVentureId: "dog-walking",
        answers: { "l7-grow": { kind: "level-up", version: 1, selected: [], picks: {}, improvePlan: [], ideas, growPlans } },
        setAnswer: () => {},
        floors: FLOORS,
      }}>
        <GrowthPlanSheet content={content} title={content.workbookPages?.find((page) => page.id === "growth-plan")?.title ?? ""} />
      </LaunchpadAnswersProvider>,
    );
  }

  it("shows every saved check-in date, one under each idea", () => {
    renderPlan(
      ["referral", "prepaid"],
      [
        { idea: "referral", options: ["free-walk"], when: "two-weeks", successCount: 2, checkIn: "three-months", checkInDate: "February 11, 2027" },
        { idea: "prepaid", options: ["subscription"], when: "in-a-month", successCount: 2, checkIn: "one-month", checkInDate: "January 11, 2027" },
      ],
    );
    expect(screen.getByRole("heading", { name: "Start a referral program" })).toBeTruthy();
    expect(screen.getByText("Free dog walk")).toBeTruthy();
    expect(screen.queryByText("Free dog walk for the person who referred")).toBeNull();
    expect(screen.getByRole("heading", { name: "Offer subscriptions and prepays" })).toBeTruthy();
    expect(screen.getByText("That's February 11, 2027.")).toBeTruthy();
    expect(screen.getByText("That's January 11, 2027.")).toBeTruthy();
    expect(screen.getByText("three months")).toBeTruthy();
    expect(screen.getByText("one month")).toBeTruthy();
  });

  it("shows the one date when only one idea was planned, and hides a missing date", () => {
    renderPlan(
      ["bundle"],
      [{ idea: "bundle", options: ["walk-wash"], when: "this-week", successCount: 1, checkIn: "two-months", checkInDate: "March 4, 2027" }],
    );
    expect(screen.getByText("That's March 4, 2027.")).toBeTruthy();
    cleanup();
    const edited = levelUpContent();
    edited.grow.dateLine = "Check-in day: {date}.";
    render(
      <LaunchpadAnswersProvider value={{
        iconVentureId: "dog-walking",
        answers: { "l7-grow": { kind: "level-up", version: 1, selected: [], picks: {}, improvePlan: [], ideas: ["bundle"], growPlans: [{ idea: "bundle", options: ["walk-wash"], when: "this-week", successCount: 1, checkIn: "two-months", checkInDate: "March 4, 2027" }] } },
        setAnswer: () => {},
        floors: FLOORS,
      }}>
        <GrowthPlanSheet content={edited} title="My growth plan" />
      </LaunchpadAnswersProvider>,
    );
    expect(screen.getByText("Check-in day: March 4, 2027.")).toBeTruthy();
    expect(screen.queryByText("That's March 4, 2027.")).toBeNull();
    cleanup();
    renderPlan(
      ["referral", "prepaid"],
      [
        { idea: "referral", options: ["free-walk"], when: "this-week", successCount: 1, checkIn: "one-month", checkInDate: "December 10, 2026" },
        { idea: "prepaid", options: ["subscription"], when: "this-week", successCount: 1, checkIn: "two-months", checkInDate: "" },
      ],
    );
    expect(screen.getByText("That's December 10, 2026.")).toBeTruthy();
    expect(screen.getByText("two months")).toBeTruthy();
    expect(screen.queryByText(/That's \./)).toBeNull();
    expect(screen.queryByText("Not answered yet")).toBeNull();
  });

  it("shows an ISO check-in day as a friendly US date", () => {
    renderPlan(
      ["referral"],
      [{ idea: "referral", options: ["free-walk"], when: "this-week", successCount: 1, checkIn: "one-month", checkInDate: "2027-02-11" }],
    );
    expect(screen.getByText("That's Feb 11, 2027.")).toBeTruthy();
    expect(screen.queryByText("That's 2027-02-11.")).toBeNull();
  });
});

describe("<LaunchpadHome> book button", () => {
  const card = (hasHandbook: boolean): InProgressVenture => ({
    ventureId: "dog-walking",
    name: "Dog walking",
    level: 1,
    floorName: "Vision and Goals",
    done: 0,
    total: 2,
    hasHandbook,
  });
  it("stays tappable before a silver is done and passes the card's level", () => {
    const open = vi.fn();
    const { rerender } = render(<LaunchpadHome inProgress={[card(false)]} onOpenVenture={() => {}} onOpenHandbook={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Open your workbook" }));
    expect(open).toHaveBeenCalledWith("dog-walking", 1);
    rerender(<LaunchpadHome inProgress={[{ ...card(true), level: 2 }]} onOpenVenture={() => {}} onOpenHandbook={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Open your workbook" }));
    expect(open).toHaveBeenLastCalledWith("dog-walking", 2);
  });
});

describe("Level 6 My budget split workbook page", () => {
  afterEach(() => window.localStorage.clear());

  function renderBudgetPage(progress = withShortcutSampleAnswers(ALL, FLOORS, "dog-walking", "Happy Paws")) {
    return render(
      <Handbook
        entry="building"
        businessName="Happy Paws"
        floors={FLOORS}
        progress={progress}
        iconVentureId="dog-walking"
        setAnswer={() => {}}
        onClose={() => {}}
        initialSheet="budget-split"
      />,
    );
  }

  it("shows the five-jar page with intro, Money I made and the record-only note", () => {
    window.localStorage.setItem("lp-venture-test:budget-money-made", "180");
    renderBudgetPage();
    const sheet = document.querySelector("[data-scripted-sheet='budget-split']")!;
    expect(sheet).toBeTruthy();
    expect(within(sheet as HTMLElement).getByRole("heading", { name: "My budget split" })).toBeTruthy();
    expect(sheet.querySelector("[data-budget-intro]")?.textContent).toBe("How I chose to split every dollar I earned across my five jars.");
    expect(sheet.querySelector("[data-money-made-playback]")?.textContent).toBe("Money I made: $180");
    const text = sheet.textContent ?? "";
    for (const label of ["Save", "Spend", "Grow your business", "Give", "Emergencies"]) expect(text).toContain(label);
    expect(sheet.querySelector("[data-budget-amount='save']")?.textContent).toBe("$81");
    expect(sheet.querySelector("[data-budget-record-only]")?.textContent).toBe("This is a plan only. No real money is moved in the app.");
  });

  it("shows the empty fallback when no Money made is known", () => {
    const base = withShortcutSampleAnswers(ALL, FLOORS, "dog-walking", "Happy Paws");
    renderBudgetPage({ ...base, answers: {} });
    const sheet = document.querySelector("[data-scripted-sheet='budget-split']")!;
    expect(sheet.querySelector("[data-money-made-empty]")?.textContent).toBe("Add how much you made to see your dollar amounts for each jar.");
  });

  it("starts Money I made from the Level 5 jobs recorded for a service kit", () => {
    const progress = withShortcutSampleAnswers(ALL, FLOORS, "dog-walking", "Happy Paws");
    const recorded = progress.answers?.["record_the_job"] as { jobs?: { paid: number }[] } | undefined;
    renderBudgetPage(progress);
    const sheet = document.querySelector("[data-scripted-sheet='budget-split']")!;
    const total = recorded?.jobs?.reduce((sum, job) => sum + job.paid, 0) ?? 0;
    if (total > 0) {
      expect(sheet.querySelector("[data-money-made-playback]")?.textContent).toBe("Money I made: $" + Math.round(total));
    } else {
      expect(sheet.querySelector("[data-money-made-empty]")).toBeTruthy();
    }
  });
});
