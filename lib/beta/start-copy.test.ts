import { describe, expect, it } from "vitest";
import {
  TESTER_ACTIONS,
  TESTER_BETA_TERMS_HREF,
  TESTER_BETA_TERMS_LINK,
  TESTER_HELP_EMAIL,
  TESTER_HELP_SENTENCE,
  TESTER_PAGE_TITLE,
  TESTER_PRIVACY_HREF,
  TESTER_PRIVACY_LINK,
  TESTER_PRIVACY_SENTENCE,
  TESTER_SCREENS,
  TESTER_TRY_ROWS,
  textOf,
  visibleTesterCopy,
} from "@/lib/beta/start-copy";

describe("locked tester instructions copy", () => {
  it("matches screen 1 word for word", () => {
    const screen = TESTER_SCREENS[0];
    expect(screen.heading).toBe("Welcome");
    expect(screen.kind).toBe("paragraphs");
    if (screen.kind !== "paragraphs") return;
    expect(textOf(screen.paragraphs[0])).toBe(
      "NextGenAchiever$ is a game-based app that teaches kids real money skills. You are entering a test version before launch, so a few things may still feel rough or look different from a finished product. You will also see a Feedback button floating on every screen so you can share notes at any point.",
    );
    expect(textOf(screen.paragraphs[1])).toBe(
      "Plan for around 15 minutes to try a few things, and feel free to play for as long as you and your child like.",
    );
  });

  it("matches screen 2 word for word", () => {
    const screen = TESTER_SCREENS[1];
    expect(screen.heading).toBe("How to get started");
    expect(screen.kind).toBe("steps");
    if (screen.kind !== "steps") return;
    expect(textOf(screen.steps[0].parts)).toBe(
      "Click Start here, choose the learning track that best fits your child (Explorer, Pathfinder, or Maverick), and start Lesson 1 as a guest.",
    );
    expect(textOf(screen.steps[1].parts)).toBe(
      "After trying one or a few lessons in the Academy, click Save progress. One screen sets up your parent account (with your email pre-filled) and your child's login.",
    );
  });

  it("matches screen 3 word for word", () => {
    const screen = TESTER_SCREENS[2];
    expect(screen.heading).toBe("How to share feedback");
    expect(screen.kind).toBe("paragraphs");
    if (screen.kind !== "paragraphs") return;
    expect(textOf(screen.paragraphs[0])).toBe(
      'Click the Feedback button on any screen to share a note as you go. Each note takes under a minute, and the more notes you share, the better. Make sure you see "Your feedback has been submitted." so you know it went through.',
    );
    expect(textOf(screen.paragraphs[1])).toBe(
      "When you finish testing, click Feedback and open the short wrap-up survey (3 to 4 quick questions) to lock in your free year. Your honest thoughts help us shape the app before launch, so share whatever you notice.",
    );
  });

  it("matches screen 4 word for word", () => {
    expect(TESTER_SCREENS[3].heading).toBe("What to try");
    expect(TESTER_TRY_ROWS.map((row) => row.text)).toEqual([
      "Try a couple of lessons in the Academy.",
      "Open the business Launchpad and try a few screens and interactions there.",
      "Play with moving money inside the Vault.",
      "Explore freely and flag any bugs or dead ends you find.",
    ]);
    expect(TESTER_HELP_SENTENCE).toBe(
      "Need help getting in? Email info@nextgenachievers.com.",
    );
    expect(TESTER_HELP_SENTENCE).toContain(TESTER_HELP_EMAIL);
    expect(TESTER_PRIVACY_SENTENCE).toBe(
      "We only collect your parent email and never your child's personal details.",
    );
    expect(TESTER_PRIVACY_LINK).toBe("Privacy Policy");
    expect(TESTER_PRIVACY_HREF).toBe("https://nextgenachievers.com/privacy");
    expect(TESTER_BETA_TERMS_LINK).toBe("Beta Terms");
    expect(TESTER_BETA_TERMS_HREF).toBe("/beta/terms");
  });

  it("keeps the word Beta off the page title and the instruction copy", () => {
    expect(TESTER_PAGE_TITLE).toBe("Tester instructions | NextGenAchiever$");
    expect(TESTER_ACTIONS).toEqual({
      skip: "Skip to Start here",
      back: "Back",
      next: "Next",
      start: "Start here",
    });
    expect(visibleTesterCopy()).toContain(TESTER_BETA_TERMS_LINK);
    for (const line of visibleTesterCopy()) {
      if (line === TESTER_BETA_TERMS_LINK) continue;
      expect(line, line).not.toMatch(/beta/i);
    }
  });

  it("points each screen at the matching Penny pose", () => {
    expect(TESTER_SCREENS.map((screen) => screen.pennySrc)).toEqual([
      "/assets/illustrations/characters/penny/penny-master-512.webp",
      "/assets/illustrations/characters/penny/penny-pointing-512.webp",
      "/assets/illustrations/characters/penny/penny-thinking-512.webp",
      "/assets/illustrations/characters/penny/penny-protip-512.webp",
    ]);
  });
});
