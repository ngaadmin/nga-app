// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import { budgetingDoor } from "@/lib/launchpad/content/budgeting/screens";
import { level5MoneyMade } from "@/lib/launchpad/content/budgeting/split";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import { LaunchpadAnswersProvider } from "@/components/launchpad/venture/identity/answers-context";
import { PictureFlow } from "@/components/launchpad/venture/screens/picture-flow";

vi.mock("@/lib/academy/lessons/story-audio/playback", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/academy/lessons/story-audio/playback")>();
  return {
    ...actual,
    playStoryClipOnScreen: vi.fn(() => Promise.resolve(false)),
    playStoryClipOnMount: vi.fn(() => Promise.resolve(false)),
    playStoryClipFromGesture: vi.fn(),
    stopStoryAudio: vi.fn(),
    storyAudioElement: vi.fn(() => null),
    installStoryAudioFallback: vi.fn(() => () => {}),
  };
});

const MONEY_KEY = "lp-venture-test:budget-money-made";
const EDITED_KEY = "lp-venture-test:budget-money-made-edited";

const found = budgetingDoor().tasks[0]!.screens[0]!;
if (found.type !== "picture") throw new Error("expected a picture screen");
const screenSpec = found;

// Cath's worked example: starting change 0, jar 100, digital 8 -> total money collected 108.
const salesLog = {
  kind: "product-sales-log",
  version: 1,
  rows: [
    { product: "Earrings", qty: 5, totalPaid: 100, paymentMethod: "cash", cashPaid: 100, digitalPaid: 0 },
    { product: "Rings", qty: 1, totalPaid: 8, paymentMethod: "digital", cashPaid: 0, digitalPaid: 8 },
  ],
  totalPaid: 108,
} as const;
const cashCheck = {
  kind: "product-cash-check",
  version: 1,
  startingChange: 20,
  cashInJar: 120,
  cashEarned: 100,
  notesTotal: 108,
  digitalPayments: 8,
  difference: 0,
  match: "exact",
} as const;

function openSplit(answers: LaunchpadAnswers, venture = "handmade-jewelry") {
  const floors = launchpadTestVentureSeed(venture).floors;
  render(
    <LaunchpadAnswersProvider value={{ iconVentureId: venture, answers, setAnswer: () => {}, floors }}>
      <PictureFlow screen={screenSpec} onExit={() => {}} onFinish={() => {}} />
    </LaunchpadAnswersProvider>,
  );
  for (let i = 0; i < 3; i += 1) {
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  }
  return screen.getByRole("textbox", { name: "Money made" }) as HTMLInputElement;
}

const dollars = (jar: string) => document.querySelector(`[data-split-dollars='${jar}']`)?.textContent;

describe("Level 6 Set your own split: Money made from Level 5", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.localStorage.clear();
  });

  it("pre-fills Money made with the Summary of sales results total revenue and updates the split dollars", () => {
    const box = openSplit({ "l5-product-sales-log": salesLog, "l5-product-cash-check": cashCheck } as unknown as LaunchpadAnswers);
    expect(box.value).toBe("88");
    // Older save: starting change 20 counts as the cash float, so revenue = 100 + 8 - 20 = 88.
    // 88 at 45 / 30 / 15 / 5 / 5 = 39.60, 26.40, 13.20, 4.40, 4.40 -> 40, 27, 13, 4, 4
    expect(dollars("save")).toBe("$40");
    expect(dollars("pay")).toBe("$26");
    expect(dollars("grow")).toBe("$13");
    expect(dollars("giving")).toBe("$5");
    expect(dollars("emergencies")).toBe("$4");
    expect(window.localStorage.getItem(MONEY_KEY)).toBe("88");
  });

  it("falls back to the Log your sales total when Check your sales total is not saved", () => {
    const box = openSplit({ "l5-product-sales-log": salesLog } as unknown as LaunchpadAnswers);
    expect(box.value).toBe("108");
  });

  it("replaces the old untouched 100 default that earlier builds saved on open", () => {
    window.localStorage.setItem(MONEY_KEY, "100");
    const box = openSplit({ "l5-product-sales-log": salesLog, "l5-product-cash-check": cashCheck } as unknown as LaunchpadAnswers);
    expect(box.value).toBe("88");
  });

  it("keeps a Money made the learner already saved on Level 6", () => {
    window.localStorage.setItem(MONEY_KEY, "75");
    const box = openSplit({ "l5-product-sales-log": salesLog, "l5-product-cash-check": cashCheck } as unknown as LaunchpadAnswers);
    expect(box.value).toBe("75");
  });

  it("keeps a learner-typed 100 instead of the Level 5 amount", () => {
    window.localStorage.setItem(MONEY_KEY, "100");
    window.localStorage.setItem(EDITED_KEY, "1");
    const box = openSplit({ "l5-product-sales-log": salesLog, "l5-product-cash-check": cashCheck } as unknown as LaunchpadAnswers);
    expect(box.value).toBe("100");
  });

  it("stays editable, and the typed value is kept on the next open", () => {
    const answers = { "l5-product-sales-log": salesLog, "l5-product-cash-check": cashCheck } as unknown as LaunchpadAnswers;
    const box = openSplit(answers);
    expect(box.value).toBe("88");
    fireEvent.change(box, { target: { value: "150" } });
    expect(box.value).toBe("150");
    expect(dollars("save")).toBe("$68");
    expect(dollars("pay")).toBe("$45");
    expect(window.localStorage.getItem(MONEY_KEY)).toBe("150");
    cleanup();
    expect(openSplit(answers).value).toBe("150");
  });

  it("keeps a pre-filled amount on reopen", () => {
    const answers = { "l5-product-sales-log": salesLog, "l5-product-cash-check": cashCheck } as unknown as LaunchpadAnswers;
    expect(openSplit(answers).value).toBe("88");
    cleanup();
    expect(openSplit(answers).value).toBe("88");
  });

  it("starts blank when Level 5 has no positive amount", () => {
    const box = openSplit({});
    expect(box.value).toBe("");
    // Blank still calculates like the old 100 default.
    expect(dollars("pay")).toBe("$30");
  });

  it("starts a service kit from the jobs recorded in Level 5 Record the job", () => {
    const answers = {
      record_the_job: {
        kind: "record-job",
        version: 1,
        jobs: [
          { serviceId: "walk", paid: 25 },
          { serviceId: "walk", paid: 30 },
        ],
      },
    } as unknown as LaunchpadAnswers;
    expect(openSplit(answers, "dog-walking").value).toBe("55");
  });

  it("moves every split jar by 5% per tap", () => {
    openSplit({});
    const pct = (label: string) => screen.getByRole("button", { name: label }).parentElement!.textContent ?? "";
    for (const jar of ["Save", "Spend", "Grow your business", "Give", "Emergencies"]) {
      const before = Number((pct(`More ${jar}`).match(/(\d+)%/) ?? [])[1]);
      fireEvent.click(screen.getByRole("button", { name: `More ${jar}` }));
      const up = Number((pct(`More ${jar}`).match(/(\d+)%/) ?? [])[1]);
      expect(up - before, jar).toBe(5);
      fireEvent.click(screen.getByRole("button", { name: `Less ${jar}` }));
      fireEvent.click(screen.getByRole("button", { name: `Less ${jar}` }));
      const down = Number((pct(`More ${jar}`).match(/(\d+)%/) ?? [])[1]);
      expect(up - down, jar).toBe(10);
    }
    expect(screen.getByText("Total 75%")).toBeTruthy();
  });
});

describe("level5MoneyMade", () => {
  it("uses total revenue: cash + digital from Log your sales, minus the cash float (older starting change counts as the float)", () => {
    expect(level5MoneyMade({ "l5-product-sales-log": salesLog, "l5-product-cash-check": cashCheck } as unknown as LaunchpadAnswers)).toBe("88");
  });
  it("uses the saved cash float on new Summary of sales results saves", () => {
    const check = { kind: "product-cash-check", version: 1, cashFloat: 25, totalCashSales: 100, totalDigitalSales: 8, totalRevenue: 83 };
    expect(level5MoneyMade({ "l5-product-sales-log": salesLog, "l5-product-cash-check": check } as unknown as LaunchpadAnswers)).toBe("83");
  });
  it("Cath's example: $125 cash + $60 digital - $25 float = $160", () => {
    const log = {
      kind: "product-sales-log",
      version: 1,
      rows: [
        { product: "Earrings", qty: 5, totalPaid: 150, paymentMethod: "mixed", cashPaid: 100, digitalPaid: 50 },
        { product: "Rings", qty: 2, totalPaid: 35, paymentMethod: "mixed", cashPaid: 25, digitalPaid: 10 },
      ],
      totalPaid: 185,
    };
    const check = { kind: "product-cash-check", version: 1, cashFloat: 25, totalCashSales: 125, totalDigitalSales: 60, totalRevenue: 160 };
    expect(level5MoneyMade({ "l5-product-sales-log": log, "l5-product-cash-check": check } as unknown as LaunchpadAnswers)).toBe("160");
  });
  it("rounds cents to whole dollars", () => {
    const log = { ...salesLog, rows: [{ product: "Rings", qty: 1, totalPaid: 8.5, paymentMethod: "digital", cashPaid: 0, digitalPaid: 8.5 }], totalPaid: 8.5 };
    const check = { ...cashCheck, startingChange: 0, cashInJar: 100, digitalPayments: 8.5 };
    expect(level5MoneyMade({ "l5-product-sales-log": log, "l5-product-cash-check": check } as unknown as LaunchpadAnswers)).toBe("9");
  });
  it("falls back to the Log your sales total when Summary of sales results is not saved", () => {
    expect(level5MoneyMade({ "l5-product-sales-log": salesLog } as unknown as LaunchpadAnswers)).toBe("108");
  });
  it("returns null with nothing positive", () => {
    expect(level5MoneyMade({})).toBeNull();
    expect(level5MoneyMade(undefined)).toBeNull();
  });
});
