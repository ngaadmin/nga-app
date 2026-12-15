/**
 * Locked tester-instructions copy for /beta/start.
 * Visible strings are Camille's sign-off. Bold and highlight are marked on
 * parts so the screen can render them without changing the words.
 */

export const TESTER_PAGE_TITLE = "Tester instructions | NextGenAchiever$";

export const TESTER_PAGE_DESCRIPTION =
  "NextGenAchiever$ is a game-based app that teaches kids real money skills.";

export const TESTER_STEP_COUNT = 4;

export const TESTER_ACTIONS = {
  skip: "Skip to Start here",
  back: "Back",
  next: "Next",
  start: "Start here",
} as const;

export const TESTER_HELP_SENTENCE =
  "Need help getting in? Email info@nextgenachievers.com.";

export const TESTER_HELP_EMAIL = "info@nextgenachievers.com";

export const TESTER_PRIVACY_SENTENCE =
  "We only collect your parent email and never your child's personal details.";

export const TESTER_PRIVACY_LINK = "Privacy Policy";

export const TESTER_PRIVACY_HREF = "https://nextgenachievers.com/privacy";

export const TESTER_BETA_TERMS_LINK = "Beta Terms";

export const TESTER_BETA_TERMS_HREF = "/beta/terms";

export type TextPart = {
  text: string;
  strong?: boolean;
  highlight?: boolean;
};

export type TesterStep = 1 | 2 | 3 | 4;

export type TryIcon = "academy" | "launchpad" | "vault" | "star";

const PENNY = "/assets/illustrations/characters/penny";

export function textOf(parts: readonly TextPart[]): string {
  return parts.map((part) => part.text).join("");
}

export function testerProgressLabel(step: TesterStep): string {
  return `Step ${step} of ${TESTER_STEP_COUNT}`;
}

export function testerProgressText(step: TesterStep): string {
  return `${step} of ${TESTER_STEP_COUNT}`;
}

export function testerStepAnnouncement(step: TesterStep, heading: string): string {
  return `${testerProgressLabel(step)}, ${heading}`;
}

const welcomeParagraph1: readonly TextPart[] = [
  {
    text: "NextGenAchiever$ is a game-based app that teaches kids real money skills. You are entering a test version before launch, so a few things may still feel rough or look different from a finished product. You will also see a ",
  },
  { text: "Feedback", strong: true },
  {
    text: " button floating on every screen so you can share notes at any point.",
  },
];

const welcomeParagraph2: readonly TextPart[] = [
  {
    text: "Plan for around 15 minutes to try a few things, and feel free to play for as long as you and your child like.",
  },
];

const startStep: readonly TextPart[] = [
  { text: "Click " },
  { text: "Start here", strong: true },
  {
    text: ", choose the learning track that best fits your child (Explorer, Pathfinder, or Maverick), and start Lesson 1 as a guest.",
  },
];

const saveStep: readonly TextPart[] = [
  {
    text: "After trying one or a few lessons in the Academy, click ",
  },
  { text: "Save progress", strong: true },
  {
    text: ". One screen sets up your parent account (with your email pre-filled) and your child's login.",
  },
];

const feedbackParagraph1: readonly TextPart[] = [
  { text: "Click the " },
  { text: "Feedback", strong: true },
  {
    text: " button on any screen to share a note as you go. Each note takes under a minute, and the more notes you share, the better. Make sure you see ",
  },
  {
    text: '"Your feedback has been submitted."',
    strong: true,
    highlight: true,
  },
  { text: " so you know it went through." },
];

const feedbackParagraph2: readonly TextPart[] = [
  { text: "When you finish testing, click " },
  { text: "Feedback", strong: true },
  {
    text: " and open the short wrap-up survey (3 to 4 quick questions) to lock in your free year. Your honest thoughts help us shape the app before launch, so share whatever you notice.",
  },
];

export const TESTER_TRY_ROWS: readonly { icon: TryIcon; text: string }[] = [
  { icon: "academy", text: "Try a couple of lessons in the Academy." },
  {
    icon: "launchpad",
    text: "Open the business Launchpad and try a few screens and interactions there.",
  },
  { icon: "vault", text: "Play with moving money inside the Vault." },
  {
    icon: "star",
    text: "Explore freely and flag any bugs or dead ends you find.",
  },
];

export const TESTER_SCREENS = [
  {
    kind: "paragraphs",
    step: 1,
    heading: "Welcome",
    pennySrc: `${PENNY}/penny-master-512.webp`,
    paragraphs: [welcomeParagraph1, welcomeParagraph2],
  },
  {
    kind: "steps",
    step: 2,
    heading: "How to get started",
    pennySrc: `${PENNY}/penny-pointing-512.webp`,
    steps: [
      { number: 1, parts: startStep },
      { number: 2, parts: saveStep },
    ],
  },
  {
    kind: "paragraphs",
    step: 3,
    heading: "How to share feedback",
    pennySrc: `${PENNY}/penny-thinking-512.webp`,
    paragraphs: [feedbackParagraph1, feedbackParagraph2],
  },
  {
    kind: "try",
    step: 4,
    heading: "What to try",
    pennySrc: `${PENNY}/penny-protip-512.webp`,
    rows: TESTER_TRY_ROWS,
  },
] as const;

export function testerScreen(step: TesterStep) {
  const screen = TESTER_SCREENS[step - 1];
  if (!screen || screen.step !== step) {
    throw new Error(`Missing tester screen ${step}`);
  }
  return screen;
}

/** Every locked string that can appear on screen, for copy checks. */
export function visibleTesterCopy(): string[] {
  const lines: string[] = [];
  for (const screen of TESTER_SCREENS) {
    lines.push(screen.heading);
    if (screen.kind === "paragraphs") {
      for (const paragraph of screen.paragraphs) lines.push(textOf(paragraph));
    } else if (screen.kind === "steps") {
      for (const step of screen.steps) lines.push(textOf(step.parts));
    } else {
      for (const row of screen.rows) lines.push(row.text);
    }
  }
  lines.push(
    TESTER_HELP_SENTENCE,
    TESTER_PRIVACY_SENTENCE,
    TESTER_PRIVACY_LINK,
    TESTER_BETA_TERMS_LINK,
    ...Object.values(TESTER_ACTIONS),
    TESTER_PAGE_TITLE,
    TESTER_PAGE_DESCRIPTION,
  );
  return lines;
}
