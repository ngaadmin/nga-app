import { describe, expect, it } from "vitest";
import { parseCustomerAnswer, parseWrapJobAnswer } from "@/lib/launchpad/content/answers";
import { CHANNELS, agreeTitles, deliverLines, feedbackWrap, howClause, findReady, findSentence, POLISH_QUESTIONS, practiceLines, practiceServiceSentence, wrapJobLines } from "@/lib/launchpad/content/getting-ready/copy";
import { AGREE_ITEMS } from "@/lib/launchpad/kits/own/dog-walking/getting-ready";
import { gettingReadyWorkbookSheets } from "@/lib/launchpad/content/getting-ready/workbook-sheets";

describe("getting ready sentences", () => {
  it("requires at least one channel and caps the extra at 60", () => {
    expect(findReady([], "")).toBe(false);
    expect(findReady(["flyers"], "")).toBe(true);
    expect(findReady(["flyers"], "x".repeat(60))).toBe(true);
    expect(findReady(["flyers"], "x".repeat(61))).toBe(false);
    expect(CHANNELS).toHaveLength(6);
  });

  it("writes the find sentence from the picked channels only", () => {
    expect(findSentence(["flyers", "friends", "noticeboard"])).toBe(
      "I'll find customers through flyers or posters, talking to friends and family, and posting on a school or community board.",
    );
    expect(findSentence(["flyers"], "Neighborhood group")).toContain("Also: Neighborhood group");
  });

  it("lists only the ticked agree titles", () => {
    expect(agreeTitles(["collect_info", "confirm_dog", "cost_payment"])).toEqual([
      AGREE_ITEMS[0]!.title,
      AGREE_ITEMS[1]!.title,
      AGREE_ITEMS[3]!.title,
    ]);
    expect(agreeTitles([])).toEqual([]);
  });

  it("keeps the sheet wording on the plan lines", () => {
    expect(deliverLines("text", "photo").lines[0]).toContain("by text");
    expect(deliverLines("text", "photo").lines[1]).toContain("a photo");
    expect(wrapJobLines("cash", "in_person").lines[0]).toBe("I will collect payment by cash on the day, and ask for feedback in person.");
    expect(deliverLines("in_person", "video").lines[0]).toBe("I will contact the owner to confirm the agreed details of the job in person.");
    expect(deliverLines("text", "video").lines[0]).toBe("I will contact the owner to confirm the agreed details of the job by text.");
    expect(deliverLines("in_person", "video").lines[1]).toBe("I will show proof by sending a short video.");
    expect(deliverLines("text", "video").lines.join(" ")).not.toMatch(/by Text|A short video|by in person/);
    expect(wrapJobLines(["cash", "transfer"], ["text", "email"]).lines[0]).toBe(
      "I will collect payment by cash on the day or bank transfer, and ask for feedback by text or email.",
    );
    expect(wrapJobLines("cash", "in_person").lines.join(" ")).not.toMatch(/funding_lender|parent/);
  });

  it("keeps the wrap-up lines that are already on the Getting Ready workbook", () => {
    const [sheet] = gettingReadyWorkbookSheets(
      { wrap_up: { kind: "wrap-job", version: 1, paymentHow: ["cash", "transfer"], feedbackHow: ["text", "email"] } },
      "Dog walking",
      false,
    ).filter((page) => page.id === "ready-b");
    const text = sheet!.blocks
      .flatMap((block) => (block.kind === "paragraph" ? block.parts.map((part) => (typeof part === "string" ? part : part.value ?? "")) : block.kind === "section" || block.kind === "sub" ? [block.text] : []))
      .join("");
    expect(text).toContain("How I'll wrap up a job");
    expect(text.match(/How I'll wrap up a job/g)).toHaveLength(1);
    expect(text).toContain("I will collect payment by cash on the day or bank transfer.");
    expect(text).toContain("I will ask the owner for feedback or a short review by text or email.");
    expect(text).not.toContain("by in person");
    const inPerson = gettingReadyWorkbookSheets(
      { wrap_up: { kind: "wrap-job", version: 1, paymentHow: ["cash"], feedbackHow: ["in_person"] } },
      "Dog walking",
      false,
    ).find((page) => page.id === "ready-b")!;
    const inPersonText = JSON.stringify(inPerson);
    expect(inPersonText).toContain("in person");
    expect(inPersonText).not.toContain("by in person");
    const deliver = gettingReadyWorkbookSheets(
      { deliver_the_job: { kind: "deliver-job", version: 1, beforeHow: "text", afterHow: "video" } },
      "Dog walking",
      false,
    ).find((page) => page.id === "ready-b")!;
    const deliverText = JSON.stringify(deliver);
    expect(deliverText).toContain("by text");
    expect(deliverText).toContain("a short video");
    expect(deliverText).not.toContain("by Text");
    expect(deliverText).not.toContain("A short video");
    expect(howClause(["in_person"], [{ id: "in_person", sentence: "face to face", prep: "" }])).toBe("face to face");
    expect(text).not.toContain("and ask for feedback");
    const empty = gettingReadyWorkbookSheets(undefined, "Dog walking", true).find((page) => page.id === "ready-b")!;
    const feedback = empty.blocks.find((block) => block.kind === "paragraph" && block.parts.some((part) => typeof part === "string" && part.includes("ask the owner for feedback")));
    expect(feedback && feedback.kind === "paragraph" && feedback.parts.some((part) => typeof part !== "string" && part.value === null)).toBe(true);
  });

  it("lowercases the practice service and groups the other feedback", () => {
    expect(practiceLines("family", "Dog walking", "weekend")[1]).toBe("I will do dog walking for them.");
    expect(practiceServiceSentence(["Dog walking"])).toBe("I will do dog walking for them.");
    expect(practiceServiceSentence(["Dog walking", "Grooming"])).toBe("I will do dog walking and grooming for them.");
    expect(practiceServiceSentence(["Dog walking", "Grooming", "Dog sitting"])).toBe("I will do dog walking, grooming, and dog sitting for them.");
    const practice = gettingReadyWorkbookSheets(undefined, "dog walking and grooming", true)
      .find((page) => page.id === "ready-c")!;
    const practiceText = JSON.stringify(practice);
    expect(practiceText).toContain("I will do ");
    expect(practiceText).toContain("dog walking and grooming");
    expect(practiceText).toContain(" for them.");
    expect(practiceText).not.toContain("I will practice");
    const wrap = feedbackWrap([
      { id: "service_explained", result: "good" },
      { id: "cost", result: "good" },
      { id: "timing", result: "good" },
      { id: "communication", result: "suggestions", suggestion: "Send a text when you are on your way, so the dog is ready." },
      { id: "delivery", result: "good" },
      { id: "payment", result: "good" },
      { id: "proof", result: "good" },
    ], ", ", "and");
    expect(wrap.notes).toEqual([
      {
        question: "Was communication clear and helpful?",
        note: "Send a text when you are on your way, so the dog is ready.",
      },
    ]);
    expect(wrap.happyLead).toBe("The customer was happy with:");
    expect(wrap.happy).toBe("how I explained the service, the cost, the times, how the service was delivered, the payment options, and the proof of completion");
    expect(JSON.stringify(wrap)).not.toContain("The other");
  });

  it("lists every good topic, and hides the happy line when none were good", () => {
    const all = POLISH_QUESTIONS.map((question) => ({ id: question.id, result: "good" as const }));
    const every = feedbackWrap(all, ", ", "and");
    expect(every.notes).toEqual([]);
    expect(every.happy).toBe("how I explained the service, the cost, the times, how we communicated, how the service was delivered, the payment options, and the proof of completion");
    const none = feedbackWrap(
      POLISH_QUESTIONS.map((question) => ({ id: question.id, result: "suggestions" as const, suggestion: "A note" })),
      ", ",
      "and",
    );
    expect(none.happyLead).toBeNull();
    expect(none.happy).toBeNull();
    expect(none.notes).toHaveLength(POLISH_QUESTIONS.length);
    const some = feedbackWrap(
      [
        { id: "cost", result: "good" as const },
        { id: "timing", result: "suggestions" as const, suggestion: "Earlier, please." },
      ],
      ", ",
      "plus",
    );
    expect(some.notes.map((note) => note.note)).toEqual(["Earlier, please."]);
    expect(some.happy).toBe("the cost");
  });

  it("keeps an old wrap string and stores customer times as slot ids", () => {
    expect(parseWrapJobAnswer({ kind: "wrap-job", version: 1, paymentHow: "cash", feedbackHow: "in_person" })).toEqual({
      kind: "wrap-job",
      version: 1,
      paymentHow: ["cash"],
      feedbackHow: ["in_person"],
    });
    expect(parseCustomerAnswer({ kind: "customer", version: 1, numberAsked: 3, yesNo: "yes", interests: ["weekdays", "15-minute-walk"], times: ["weekday_morning", "not-a-slot"] })?.times).toEqual(["weekday_morning"]);
  });
});
