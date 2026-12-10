# Module 1 (new) test build notes, 10 Dec 2026

TEST BUILD ONLY. Draft PR. Do not merge and do not publish to any database until Cath says yes.

Source: Cath's Mac `Academy Content/module-1-screens.xlsx`, modified 9 Dec 2026 9:56pm Brisbane time
(md5 2f6011db5fe87084feb4fb14ba916c1b). The committed `module-1-screens.xlsx` is that file with only
the build changes listed below.

Explorer row 2 (the opener ends "Are you ready? Let's go!") and Explorer row 11 (Lesson 1 Screen 7,
TARGET 18, LABEL Savings) are approved by Cath (10 Dec 2026) and built as written.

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

## Lesson 8 branching: template support added (content unchanged)

- `SET cash` accepts spaces and a dollar sign (`SET cash = $9`), and several SET steps in a row apply in order.
- `ENTRY: SET cash …` sets path cash when the screen opens (Screen 5: $9 / $16 / $32).
- `CONTINUE → SET cash … → GO Screen X` changes path cash when Continue is pressed (Screens 5-redirect,
  5-buy, 6-chore).
- `DOOR 1:` … `DOOR 3:` are numbered paths on a spotlight decision (Screen 6, three options).
- A spotlight with no choices and a `CONTINUE → GO` ("No choices (directed)", Screen 3) plays as a
  continue card. The "No choices (directed)" line is an authoring note and is not shown.

## Pictures

Added to `public/assets/illustrations` (new file names, never served before this branch):
`characters/pairs/explorer-m1-l1-intro-lars-family-r3.webp`, `characters/pairs/prop-ex-m1-art-supplies-r2.webp`,
`characters/pairs/prop-ex-m1-drink-sign-r1.webp`, `characters/pairs/prop-ex-m1-water-bottle-r1.webp`,
`characters/pairs/prop-mv-m1-chore-list-r1.webp`, `characters/pairs/prop-mv-m1-phone-r1.webp`,
`characters/pairs/prop-mv-m1-wallet-r1.webp`, `pairs/senna-older-max-sidebyside-r3-512.webp`.

Four were re-encoded from the same files to fit the upload caps (same 1600x1200 size, same name, WebP):
lars-family-r3 207,710 to 86,992 bytes; water-bottle 129,582 to 117,640; chore-list 389,748 to 103,748;
phone 352,590 to 116,878.

Still open before a load: `explorer-m1-l1-intro-lars-family-r3.webp` and `lars-walking-512.webp` are held Lars
art that is not in Jasper's approved 31 Oct set. `holly-immi-chatting.webp` (existing file, 200KB) is over the
120KB cap. `max-celebrating-512.webp` and `pippa-celebrating-512.webp` are not drawn.
