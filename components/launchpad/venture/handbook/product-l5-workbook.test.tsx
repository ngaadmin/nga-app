// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { HandbookPage } from "@/components/launchpad/venture/handbook/handbook-page";
import { LaunchpadAnswersProvider } from "@/components/launchpad/venture/identity/answers-context";
import { SurfaceCopyProvider } from "@/components/launchpad/venture/surface-copy";
import type { LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import type { LaunchpadSurfaceCopy } from "@/lib/launchpad/content/surface-copy";
import type { LaunchpadSilver, LaunchpadVenturePayload } from "@/lib/launchpad/content/types";
import { fillServiceTemplate, type LaunchpadKit, type ServiceTemplate } from "@/lib/launchpad/kits/template";
import { handbookPages, type HandbookPageView } from "@/lib/launchpad/venture-test/handbook";
import { EMPTY_VENTURE_TEST_PROGRESS } from "@/lib/launchpad/venture-test/venture-test-progress";

afterEach(cleanup);

const root = process.cwd();
const read = <T,>(rel: string) => JSON.parse(readFileSync(path.join(root, rel), "utf8")) as T;
const template = read<ServiceTemplate>("content/launchpad/kits/service-template.json");
const kit = (id: string) => fillServiceTemplate(template, read<LaunchpadKit>("content/launchpad/kits/" + id + ".kit.json")).payload as unknown as LaunchpadVenturePayload;
const hj = kit("handmade-jewelry");
const dog = kit("dog-walking");
const lawn = kit("lawn-mowing");

const allTasks = (p: LaunchpadVenturePayload) => p.floors.flatMap((f) => f.silvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.map((t) => t.id))));
const l5Sheets = (p: LaunchpadVenturePayload, answers: LaunchpadAnswers = {}) => {
  const progress = { ...EMPTY_VENTURE_TEST_PROGRESS, completedTaskIds: allTasks(p), answers };
  return handbookPages(progress, p.floors).filter((page) => page.level === 5);
};

const PRODUCT_SHEETS = ["product-plan-a", "product-plan-b", "product-sales-day", "product-sales-record", "product-stock-take", "product-feedback", "product-profit"];
const SERVICE_SHEETS = ["ready-before", "ready-after", "order-tracker", "job-record"];

const populated: LaunchpadAnswers = {
  "l1-offer": { kind: "selection", version: 1, selected: ["earrings", "necklace-with-pendant"] },
  "l5-product-location": { kind: "selection", version: 1, selected: ["school-fair-market", "online-adult"] },
  "l5-product-prep": { kind: "selection", version: 1, selected: ["finished-products", "table-display", "extra-flyers"] },
  "l5-product-table": { kind: "selection", version: 1, selected: ["lay-out-neatly", "stand-back-check"] },
  "l5-product-pitch": { kind: "fields", version: 1, values: { pitch: "Hi! I make handmade jewelry. Would you like to take a closer look?" } },
  "l5-product-checkin": { kind: "selection", version: 1, selected: ["good-start"] },
  "l5-product-feedback": { kind: "fields", version: 1, values: { "liked-most": "The bright colors", "asked-next": "A matching keychain", "next-idea": "Add a smaller size" } },
  "l5-product-sales-log": {
    kind: "product-sales-log",
    version: 1,
    rows: [
      { product: "Earrings", qty: 4, totalPaid: 32, paymentMethod: "mixed", cashPaid: 20, digitalPaid: 12 },
      { product: "Necklace with pendant", qty: 2, totalPaid: 20, paymentMethod: "cash", cashPaid: 20, digitalPaid: 0 },
    ],
    totalPaid: 52,
  },
  "l5-product-stock-take": {
    kind: "product-stock-take",
    version: 1,
    rows: [
      { product: "Earrings", started: 10, leftOver: 6, sold: 4 },
      { product: "Necklace with pendant", started: 5, leftOver: 3, sold: 2 },
    ],
    topSeller: "Earrings",
    restock: "Earring hooks, Jump rings",
    restockPicked: ["Earring hooks", "Jump rings"],
  },
  "l5-product-cash-check": {
    kind: "product-cash-check",
    version: 1,
    startingChange: 10,
    cashInJar: 50,
    cashEarned: 40,
    notesTotal: 52,
    digitalPayments: 12,
    difference: 0,
    match: "exact",
  },
} as unknown as LaunchpadAnswers;

function show(payload: LaunchpadVenturePayload, page: HandbookPageView, answers: LaunchpadAnswers) {
  render(
    <SurfaceCopyProvider value={payload.surface as unknown as LaunchpadSurfaceCopy}>
      <LaunchpadAnswersProvider value={{ iconVentureId: payload.ventureId, answers, setAnswer: () => {}, floors: payload.floors }}>
        <HandbookPage page={page} editable={false} iconVentureId={payload.ventureId} />
      </LaunchpadAnswersProvider>
    </SurfaceCopyProvider>,
  );
  return (document.body.textContent ?? "").replace(/\s+/g, " ");
}

function productPage(sheet: string, answers: LaunchpadAnswers) {
  const page = l5Sheets(hj, answers).find((p) => p.sheet === sheet);
  expect(page, sheet).toBeTruthy();
  return show(hj, page!, answers);
}

describe("Product Level 5 workbook pages", () => {
  it("Handmade Jewelry emits the six product Level 5 workbook pages in order", () => {
    expect(l5Sheets(hj).map((p) => p.sheet)).toEqual(PRODUCT_SHEETS);
  });

  it("service kits (Dog Walking, Yard Maintenance) keep their Level 5 workbook pages unchanged", () => {
    for (const p of [dog, lawn]) {
      const sheets = l5Sheets(p).map((page) => page.sheet);
      expect(sheets).toEqual(SERVICE_SHEETS);
      for (const sheet of PRODUCT_SHEETS.filter((s) => s !== "product-plan-a")) expect(sheets).not.toContain(sheet);
    }
  });

  it("product kits never get the service order tracker preview", () => {
    const l4 = hj.floors.flatMap((f) => f.silvers).find((s) => s.id === "l4-s1")!;
    const done = l4.bronzes.flatMap((b) => b.tasks.map((t) => t.id));
    const pages = handbookPages({ ...EMPTY_VENTURE_TEST_PROGRESS, completedTaskIds: done }, hj.floors);
    expect(pages.some((p) => p.sheet === "order-tracker")).toBe(false);
  });

  it("carries all workbook copy in the product payload", () => {
    const screens = hj.floors.flatMap((f) => f.silvers).flatMap((s: LaunchpadSilver) => s.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens)));
    const withCopy = screens.filter((sc) => sc.type === "product-sales" && sc.workbook);
    expect(withCopy).toHaveLength(10);
  });

  it("My sales plan page A shows the payload title, the first two headings and saved answers", () => {
    const text = productPage("product-plan-a", populated);
    for (const t of ["My sales plan", "Where I chose to sell", "A school fair or local market", "What I packed and prepped"]) {
      expect(text).toContain(t);
    }
    for (const t of ["How I planned my setup", "My sales pitch"]) expect(text).not.toContain(t);
  });

  it("My sales plan page B shows the setup heading, the pitch and saved answers", () => {
    const text = productPage("product-plan-b", populated);
    for (const t of ["My sales plan", "How I planned my setup", "My sales pitch", "Would you like to take a closer look?"]) {
      expect(text).toContain(t);
    }
    for (const t of ["Where I chose to sell", "What I packed and prepped"]) expect(text).not.toContain(t);
  });

  it("My sales plan pages show the payload empty fallbacks", () => {
    const a = productPage("product-plan-a", {});
    for (const t of ["No locations picked yet.", "No prep items checked yet."]) expect(a).toContain(t);
    const b = productPage("product-plan-b", {});
    for (const t of ["No setup items checked yet.", "No pitch saved yet."]) expect(b).toContain(t);
  });

  it("My sales day shows the check-in label, tailored line and location recap", () => {
    const text = productPage("product-sales-day", populated);
    for (const t of ["My sales day", "How my sales day went", "Good start", "Solid first step. Every sale teaches you something new.", "Where I sold:", "A school fair or local market"]) {
      expect(text).toContain(t);
    }
  });

  it("My sales day shows its empty fallback", () => {
    expect(productPage("product-sales-day", {})).toContain("Pick how your sales day went to log your check-in.");
  });

  it("My sales summary shows the sales table and the four summary lines", () => {
    const text = productPage("product-sales-record", populated);
    for (const t of ["My sales summary", "What I sold", "Product", "Sold", "Total", "Cash", "Digital", "Earrings", "Total sales logged", "$52", "My sales results", "Total cash sales", "Total digital sales", "Cash float", "Total revenue"]) {
      expect(text).toContain(t);
    }
    // Older save: starting change 10 counts as the cash float. Cash 40 + digital 12 - 10 = 42.
    const lines = Object.fromEntries(
      [...document.querySelectorAll("[data-summary-line]")].map((el) => [el.getAttribute("data-summary-line"), el.querySelector("dd")?.textContent]),
    );
    expect(lines).toEqual({ cash: "$40", digital: "$12", float: "$10", revenue: "$42" });
    for (const old of ["cash check", "Starting change", "Cash in jar", "Money I collected", "Sales I logged", "matched", "Off by"]) {
      expect(text.toLowerCase()).not.toContain(old.toLowerCase());
    }
  });

  it("My sales summary uses the saved cash float on new Summary of sales results saves", () => {
    const saved = { ...populated, "l5-product-cash-check": { kind: "product-cash-check", version: 1, cashFloat: 7, totalCashSales: 40, totalDigitalSales: 12, totalRevenue: 45 } } as unknown as LaunchpadAnswers;
    productPage("product-sales-record", saved);
    expect(document.querySelector('[data-summary-line="revenue"] dd')?.textContent).toBe("$45");
  });

  it("My sales summary shows empty fallbacks", () => {
    const text = productPage("product-sales-record", {});
    expect(text).toContain("No sales logged yet.");
    expect(text).toContain("Fill in Summary of sales results to see your cash float and total revenue.");
  });

  it("My stock take shows counts, top seller and restock supplies", () => {
    const text = productPage("product-stock-take", populated);
    for (const t of ["My stock take", "What I started with and what was left", "Started", "Left", "My top seller", "Earrings", "Supplies I need to restock", "Earring hooks", "Jump rings"]) {
      expect(text).toContain(t);
    }
  });

  it("My stock take shows empty fallbacks", () => {
    const text = productPage("product-stock-take", {});
    for (const t of ["No stock counts saved yet.", "No top seller picked yet.", "No supplies marked for restock."]) expect(text).toContain(t);
  });

  it("What buyers told me shows the three feedback blocks", () => {
    const text = productPage("product-feedback", populated);
    for (const t of ["What buyers told me", "What buyers liked most", "The bright colors", "What buyers asked for next", "A matching keychain", "One idea I will try next time", "Add a smaller size"]) {
      expect(text).toContain(t);
    }
  });

  it("What buyers told me shows empty fallbacks", () => {
    const text = productPage("product-feedback", {});
    expect(text).toContain("No notes saved yet.");
    expect(text).toContain("No idea saved yet.");
  });

  it("My sales profit shows the definition, row labels, total and record-only footer without pipe separators", () => {
    const text = productPage("product-profit", populated);
    for (const t of ["My sales profit", "Profit is the money left over after supply costs.", "Sales", "Supply costs", "Profit", "Total profit", "This is a record only. No real money is handled in the app."]) {
      expect(text).toContain(t);
    }
    expect(text).not.toContain("|");
  });

  it("My sales profit uses a supply cost the learner changed on See your profit", () => {
    const before = productPage("product-profit", populated);
    expect(before).toContain("$4.40");
    cleanup();
    const edited = {
      ...populated,
      "l5-product-supply-costs": { kind: "product-supply-costs", version: 1, rows: [{ index: 0, product: "Earrings", supplyCost: 2 }] },
    } as unknown as LaunchpadAnswers;
    const after = productPage("product-profit", edited);
    expect(after).toContain("$2");
    expect(after).not.toContain("$4.40");
    // Earrings profit 32 - 2 = 30 (was 27.60); total profit rises by 2.40.
    expect(after).toContain("$30");
    expect(before).toContain("$34.10");
    expect(after).toContain("$36.50");
  });

  it("My sales profit shows its empty fallback", () => {
    expect(productPage("product-profit", {})).toContain("Log your sales to see your profit.");
  });
});
