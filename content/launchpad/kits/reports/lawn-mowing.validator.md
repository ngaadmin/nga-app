# Kit validator report: Yard Maintenance (lawn-mowing)

Source: content/launchpad/kits/source/yard-maintenance-working-17-dec.xlsx (copy of Yard Maintenance WORKING (17 Dec).xlsx, column J)
Result: PASS. 0 errors, 1 warnings, 12 notes.
Learner-visible strings with a dog word: 0.
Business-specific images still placeholders: 18.

## Findings

| Level | Check | Where | Detail |
|---|---|---|---|
| info | derived slot | pricing.example | Filled from template default with [[job_noun]]. |
| info | derived slot | marketing_materials.proof-pairs | Filled from proofs that start with a shared flyer extra line. |
| info | derived slot | l7-grow.new-service.options | Filled from l1-offer (Q5: the Level 1 services only). |
| info | derived slot | surface.service-names | Filled from l1-offer. |
| info | unused token | venture_noun | "yard maintenance service" is not used by the template. |
| info | unused token | job_noun | "landscaping" is not used by the template. |
| info | unused token | pet_noun | "yard" is not used by the template. |
| info | unused token | finish_business_line | "Your yard maintenance business is ready." is not used by the template. |
| info | unused token | workbook_scribble | "hedge" is not used by the template. |
| info | sheet | row 2 | l1-goal-help-others.benefit has a value but is dropped: Help Others benefits dropped. The screen no longer has the dropdown. |
| warn | sheet | T5-T7 | Derived tokens, not in the sheet: care_for_plural "yards", job_noun_plural "landscaping", competitor_short "services" (the "Walkers checked" heading becomes "Services checked"). |
| info | sheet | row 7 | Icons used: Grass, Leaf, Flower (Cath, 17 Dec 2026). Dropped: Hedge. |
| info | sheet | row 24 | Taking-order scribbles are TBC. The page shows the art placeholder. |

## Image placeholders (for Storybird's count)

| # | Art | Screen and slot | What it should show |
|---|---|---|---|
| 1 | Logo icon "Grass" | Level 1 > Build your identity > Design your logo (icon step, l1-s3-b2-t1-icon); also every logo shown in the workbook and on the tile badge | Grass glyph, white on the logo color (placeholder: dashed ring with the letter G) |
| 2 | Logo icon "Leaf" | Level 1 > Build your identity > Design your logo (icon step, l1-s3-b2-t1-icon); also every logo shown in the workbook and on the tile badge | Leaf glyph, white on the logo color (placeholder: dashed ring with the letter L) |
| 3 | Logo icon "Flower" | Level 1 > Build your identity > Design your logo (icon step, l1-s3-b2-t1-icon); also every logo shown in the workbook and on the tile badge | Flower glyph, white on the logo color (placeholder: dashed ring with the letter F) |
| 4 | paw art | Workbook: the small heading doodle on every workbook page (handbook-page Doodle) | Small outline motif for the business, next to page headings |
| 5 | paw art | Workbook: margin doodles on long pages (scribble rhythm, 1 of 4 business doodles) | Business motif, small, in the page margin |
| 6 | paw art | Workbook: Level 4 marketing sheet, flyer section pin | Business motif next to the flyer words |
| 7 | paw art | Level 2 > Decide what to sell: offer summary, beside the extras line (AnchorDoodle) | Business motif, about 128px |
| 8 | paw art | Level 5 > Get ready for the job (l5-s2-b1) and Record the job (l5-s3-b1): screen doodles | Business motif among the star and coins doodles |
| 9 | paw art | Templates: business card template scribble | Business motif on the business card |
| 10 | bone art | Workbook: margin doodles on long pages (scribble rhythm) | Second business motif (a yard tool or similar) |
| 11 | bone art | Workbook: pinned doodles on the Level 2 pricing and Level 5 wrap pages | Second business motif |
| 12 | bone art | Level 5 > Wrap up the job (l5-s2-b2): screen doodles | Second business motif with sparkle and heart |
| 13 | treats art | Workbook: margin doodles (scribble rhythm) and the Level 5 ready page pin | Third business motif (a small cluster, for example leaves or grass clippings) |
| 14 | treats art | Level 5 > Get ready for the job (l5-s2-b1): screen doodles | Third business motif with paw and star |
| 15 | beagle art | Templates: Taking a customer order, page 1 scribble (surface.templates.pages[0].scribble) | Large scribble for the business, top of the page (Storybird's T10 says hedge) |
| 16 | beagle art | Workbook: weekly focus sheet large scribble | Large business scribble |
| 17 | pawtrail art | Workbook: Level 2 product sheet and planning sheets (LargeScribble pawtrail) | Large trail or path scribble for the business |
| 18 | pawtrail art | Workbook: Level 4 marketing sheet large scribble | Large trail or path scribble for the business |
