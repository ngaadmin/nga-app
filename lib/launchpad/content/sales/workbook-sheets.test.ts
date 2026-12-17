import { describe, expect, it } from "vitest";
import type { LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import { salesWorkbookSheets } from "@/lib/launchpad/content/sales/workbook-sheets";
import { LAUNCHPAD_SURFACE_COPY } from "@/lib/launchpad/content/surface-copy";

const answers: LaunchpadAnswers = {
  sales_channels: {
    kind: "sales-channels",
    version: 1,
    selected: ["flyers", "friends", "online", "cards"],
    where: {
      flyers: ["school", "shop"],
      friends: ["see", "message"],
      online: ["page"],
      cards: ["cafe"],
    },
  },
  marketing_materials: {
    kind: "marketing-materials",
    version: 1,
    mainService: "dog-walking",
    secondService: "grooming",
    hook: "too-busy",
    proof: "photo",
    pieces: { "flyer-book": "message", "flyer-extra": "friendly", "verbal-close": "book", "message-close": "book", "online-close": "reply" },
  },
  "l2-price": {
    kind: "price",
    version: 1,
    prices: [
      { serviceId: "dog-walking", price: 15, costPerJob: 0, keptPerJob: 15 },
      { serviceId: "grooming", price: 25, costPerJob: 0, keptPerJob: 25 },
    ],
  },
  tell_people: { kind: "tell-people", version: 1, counts: { flyers: 20, see: 8, message: 6, days: 7, ask: 3, cards: 20, stores: 3 } },
};

describe("Level 4 workbook playback", () => {
  it("drops a saved unfinished channel without throwing", () => {
    const sheets = salesWorkbookSheets(
      {
        sales_channels: {
          kind: "sales-channels",
          version: 1,
          selected: ["tbc", "flyers"],
          where: { flyers: ["school"], tbc: ["school"] },
        },
      },
      "Happy Paws",
    );
    const text = JSON.stringify(sheets);
    expect(text).not.toContain("TBC");
    expect(text).toContain("Flyers or posters");
  });

  it("plays the selected channels back and underlines only the marketing short name", () => {
    const sheets = salesWorkbookSheets(answers, "Happy Paws");
    const where = sheets.find((sheet) => sheet.id === "sales-where");
    const text = JSON.stringify(where);
    expect(text).toContain("Flyers or posters");
    expect(text).toContain("at school (with permission)");
    expect(where?.blocks.some((block) => block.kind === "sub" && block.underline)).toBeFalsy();
    const flyer = sheets.find((sheet) => sheet.blocks.some((block) => block.kind === "sub" && block.underline === "flyer"));
    expect(flyer?.blocks.some((block) => block.kind === "sub" && block.text === "What my flyer will say" && block.underline === "flyer")).toBe(true);
    const verbal = sheets.find((sheet) => sheet.blocks.some((block) => block.kind === "sub" && block.text === "What I will say in person"));
    expect(verbal?.blocks.some((block) => block.kind === "sub" && block.underline === "in person")).toBe(true);
    const tell = sheets.find((sheet) => sheet.id === "sales-tell");
    expect(JSON.stringify(tell)).toContain("20");
    expect(tell?.blocks.some((block) => block.kind === "sub" && block.underline)).toBeFalsy();
    expect(JSON.stringify(tell)).toContain("I will share the post online ");
  });

  it("reads the channel headings and the share line from the payload", () => {
    const copy = {
      ...LAUNCHPAD_SURFACE_COPY.sales,
      pieceHeadings: { ...LAUNCHPAD_SURFACE_COPY.sales.pieceHeadings, flyer: "A payload flyer heading" },
      sharePost: "A payload share line ",
    };
    const sheets = salesWorkbookSheets(answers, "Happy Paws", copy as typeof LAUNCHPAD_SURFACE_COPY.sales);
    const text = JSON.stringify(sheets);
    expect(text).toContain("A payload flyer heading");
    expect(text).not.toContain("What my flyer will say");
    expect(text).toContain("A payload share line ");
    expect(text).not.toContain("I will share the post online ");
  });

  it("plays the noticeboard back in the workbook", () => {
    const board: LaunchpadAnswers = {
      ...answers,
      sales_channels: { kind: "sales-channels", version: 1, selected: ["noticeboard"], where: { noticeboard: ["library"] } },
      tell_people: { kind: "tell-people", version: 1, counts: { board: 3 } },
    };
    const sheets = salesWorkbookSheets(board, "Happy Paws");
    const where = JSON.stringify(sheets.find((sheet) => sheet.id === "sales-where"));
    expect(where).toContain("Noticeboard in a public place");
    expect(where).toContain("a library");
    const market = sheets.find((sheet) => sheet.blocks.some((block) => block.kind === "sub" && block.underline === "noticeboard"));
    expect(market?.blocks.some((block) => block.kind === "sub" && block.text === "What my noticeboard will say")).toBe(true);
    const tell = JSON.stringify(sheets.find((sheet) => sheet.id === "sales-tell"));
    expect(tell).toContain("I will put up ");
    expect(tell).toContain("posters on a noticeboard.");
    expect(tell).toContain("3");
  });
});
