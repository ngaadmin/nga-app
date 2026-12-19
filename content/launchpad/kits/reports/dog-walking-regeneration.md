# Dog walking regeneration

Template + dog-walking.kit.json gives the code-built dog walking payload exactly (checked by this tool and kits.test.ts).
Compared with the live beta payload (5faef6fa), 12 paths differ. Each is a 17 Dec 2026 test-copy knock-on:

- `floors.1.silvers.0.bronzes.1.tasks.0.screens.0.timesTitle`: "When did your customers want walks?" -> "When did your customers want dog walking?"
- `floors.1.silvers.1.bronzes.2.tasks.0.screens.0.copy.howTo`: "For example, a 30-minute walk at $15: restock for that walk is $0.30, so you keep $14.70. If what you keep is too small, try a higher price. You can charge mor -> "For example, 30 minutes of dog walking at $15: restock for that visit is $0.30, so you keep $14.70. If what you keep is too small, try a higher price. You can 
- `floors.3.silvers.0.bronzes.0.tasks.0.screens.0.channels`: 4 items -> 5 items. Added: {"id":"noticeboard","label":"Noticeboard in a public place (supermarket, sports club, community center)"}
- `floors.3.silvers.0.bronzes.0.tasks.0.screens.0.whereGroups`: 4 items -> 5 items. Added: {"channelId":"flyers","heading":"Flyers or posters","label":"Where does it go up?","allowOwn":true,"options":[{"id":"school","label":"At sch; {"channelId":"cards","heading":"Business cards","label":"Where would you leave them?","allowOwn":true,"options":[{"id":"cafe","label":"At a ; {"channelId":"noticeboard","heading":"Noticeboard in a public place (supermarket, sports club, community center)","label":"Where does it go 
- `floors.3.silvers.0.bronzes.0.tasks.0.screens.0.wherePages.1`: 2 items -> 3 items. Added: "noticeboard"
- `floors.6.silvers.0.bronzes.0.tasks.0.screens.0.content.grow.ideas.4.options.0.label`: "Lawn mowing" -> "Yard maintenance"
- `floors.6.silvers.0.bronzes.0.tasks.0.screens.0.content.grow.ideas.4.options.0.sentence`: "lawn mowing" -> "yard maintenance"
- `floors.6.silvers.0.bronzes.1.tasks.0.screens.0.content.grow.ideas.4.options.0.label`: "Lawn mowing" -> "Yard maintenance"
- `floors.6.silvers.0.bronzes.1.tasks.0.screens.0.content.grow.ideas.4.options.0.sentence`: "lawn mowing" -> "yard maintenance"
- `floors.6.silvers.0.bronzes.2.tasks.0.screens.0.content.grow.ideas.4.options.0.label`: "Lawn mowing" -> "Yard maintenance"
- `floors.6.silvers.0.bronzes.2.tasks.0.screens.0.content.grow.ideas.4.options.0.sentence`: "lawn mowing" -> "yard maintenance"
- `surface.sheets.wantedWalks`: "They wanted walks" -> "Times customers asked for"
