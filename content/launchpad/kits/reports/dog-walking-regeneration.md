# Dog walking regeneration

Template + dog-walking.kit.json gives the code-built dog walking payload exactly (checked by this tool and kits.test.ts).
Compared with the live beta payload (5faef6fa), 10 paths differ. Each is a 17 Dec 2026 test-copy knock-on:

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
