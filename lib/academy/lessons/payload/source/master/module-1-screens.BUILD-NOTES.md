# Module 1 (new) test build notes, 10 Dec 2026

TEST BUILD ONLY. Draft PR. Do not merge and do not publish to any database until Cath says yes.

Source: Cath's Mac `Academy Content/module-1-screens.xlsx`, modified 9 Dec 2026 9:56pm Brisbane time
(md5 2f6011db5fe87084feb4fb14ba916c1b). The committed `module-1-screens.xlsx` is that file with only
the build changes listed below.

## Flagged: "Recommended" values Cath has not approved yet

These are built exactly as the workbook's Recommended values. They need Cath's yes before merge.

- **M1 Explorer row 2** (module-opening Scenario Beat, picture `explorer-m1-l1-intro-lars-family-r3.webp`):
  the last line reads "Are you ready? Let's go!" The app plays this as the FOLLOW prompt after the beat.
  Workbook note: "Recommended: the last line now reads "Are you ready? Let's go!", because that is the exact
  line the app plays as the follow-on prompt, so it works with no app change. The rest of the v3 beat is unchanged."
- **M1 Explorer row 11** (Lesson 1 Screen 7, savings-goal): `TARGET: 18`, `LABEL: Savings`,
  `ITEMS: Comic book ($6) Hot chips ($3) Gummy bears ($4) Sunglasses ($5)`.
  Workbook note: "Recommended: TARGET 18 and LABEL Savings, because the four skipped buys add up to $18.
  Recommended: the meter counts money Lars chose not to spend this week, not cash in hand, so it does not
  clash with the $5 he still has in the next beat."

## Build changes to the workbook (no copy changed)

1. Audio left out: every Audio File Name cell on the three M1 tabs was cleared (99 cells, the 33 Scenario
   Beats per cohort). The column header stays, because the reader requires it. Beats play with no narration.
2. Empty scaffold rows removed: rows for later modules that hold only a Module Number and Lesson Number and
   no content (M1 Explorer rows 118 to 144, M1 Pathfinder rows 118 to 153, M1 Maverick rows 118 to 162).
   The reader rejects any non-Module-1 row on an M1 tab.
3. Lesson Details, Module 1 Lesson 9 (rows 10, 46, 91): Skill Name and Skill ID cleared. The cells held a
   combined description of all three skill checks, which is not a single registry Skill ID. This matches
   the old workbook, where Lesson 9 Skill Name and Skill ID were blank.
4. Lesson 9 Screen 1 hub (row 110 on each tab): "BUTTON: Complete Lesson → GO Screen 8 (appears only WHEN
   all three skills are done)" written in the template syntax "BUTTON: Complete Lesson → GO Screen 8 WHEN
   complete". The label "Complete Lesson" and the behavior are unchanged. The STATE line was left as is.

## Known blocker: Lesson 8 does not play in any cohort

The reader accepts Lesson 8, but the player refuses it. The new branching screens use syntax the current
game templates don't support. Not changed, because it needs either a template change or a content
decision from Cath:

- Screen 3 (spotlight-rounds): "No choices (directed)" with CONTINUE. Spotlight-rounds needs two choices.
- Screen 5: "ENTRY: SET cash = $9" (Pathfinder $16, Maverick $32). ENTRY is not read, so cash is not set.
- Screens 5-redirect, 5-buy and 6-chore (binary-choice): "CONTINUE → SET cash ... → GO". A CONTINUE
  screen can't change cash, and "SET cash = $4" with a dollar sign is not read.
- Screen 6 (spotlight-rounds): DOOR 1, DOOR 2 and DOOR 3. Spotlight-rounds supports CHOICE A and B only.

## Pictures

Added to `public/assets/illustrations` (new file names, nothing overwritten):
`characters/pairs/explorer-m1-l1-intro-lars-family-r3.webp`, `characters/pairs/prop-ex-m1-art-supplies-r2.webp`,
`characters/pairs/prop-ex-m1-drink-sign-r1.webp`, `characters/pairs/prop-ex-m1-water-bottle-r1.webp`,
`characters/pairs/prop-mv-m1-chore-list-r1.webp`, `characters/pairs/prop-mv-m1-phone-r1.webp`,
`characters/pairs/prop-mv-m1-wallet-r1.webp`, `pairs/senna-older-max-sidebyside-r3-512.webp`.

Over the upload size caps, so the media upload will refuse them until smaller approved files are supplied:
`explorer-m1-l1-intro-lars-family-r3.webp` (203KB, held Lars art, 90KB cap), `prop-ex-m1-water-bottle-r1.webp`
(127KB, 120KB cap), `prop-mv-m1-chore-list-r1.webp` (381KB), `prop-mv-m1-phone-r1.webp` (344KB).
