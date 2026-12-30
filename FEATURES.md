# Anytown, Feature Canon

The maintained list of what the game does. Anytown (the fictional starter
town) is the prototype block: new features debut there in miniature, then
spread to generated and downloaded districts. Everything is procedural, 
one self-contained HTML file, drawn and synthesised in code, no binary
assets except the packed Lincoln Memorial model and optional tour voice
clips. Hard constraints: single file, build fails over
5 × 1,474,560 bytes (`scripts/build.mjs`), `npm run lint` and `npm test`
must stay green. Nothing is pushed or published without an explicit go-ahead.

## World and districts
- **Raised roads stay clear.** No roof reaches into a deck above it, rails open
  where roads meet, and `scripts/road-check.mjs` drives every road around a
  place and lists each spot that would stop a car.
- **Places to explore** (`src/places.js`): regions, then parks, landmarks, water
  and towns, each marked Early version, Taking shape or Most detailed so far (none is
  finished), with a filter,
  a Wikipedia preview, "Suggest a place" and a link to [PLACES.md](PLACES.md).
- **National parks**, all 64: ground, rock layers and plants by region and land
  cover (`src/wild.js`, `src/woods.js`), timber and stone lodges, no made-up
  houses, street lamps or sidewalks. One arrives facing the view.
- **Plaques** beside park roads (`src/plaques.js`): F opens the Wikipedia
  article. "You are in ..." in the menu lists the nearest and shows the way.
- **Landmarks made by hand** go through one list (`src/handmade.js`).
  Delicate Arch is the example that PLACES.md explains.
- **Flags** are those of the country one is in (`src/nation.js`, `src/flags.js`).
  Without a connection, poles abroad stay bare.
- Fictional Anytown, USA (seeded procedural county: grid streets, farms,
  fields, groves, Main Street businesses), also the showcase street.
  Canon: Anytown is co-located with **Mount Pleasant, Iowa** (40.978°N,
  91.551°W) in a parallel dimension, same map spot, fictional town, so
  the fake and the real never collide. Its distance signs use Mount
  Pleasant road miles (Iowa City 55, Cedar Rapids 75, Des Moines 135).
  Switching to a real town is a **portal** step between dimensions;
  search results are labelled "Portal to …" accordingly.
- Downloaded real towns/cities from OSM tiles around any searched place
  (named search, coordinates, links to a spot), streamed in tiles as you travel.
- Homes and businesses fit the region: 29 house styles in 17 U.S. regions,
  chosen from Census housing age and type near each block, with use and height
  from FEMA where known (`src/locale.js`, `src/styles.js`). Street and yard
  trees follow the region and season. `scripts/town-shots.mjs` pictures any town.
- Tall New York buildings carry wooden rooftop water tanks (a few in Chicago,
  Philadelphia and Boston), visible across the skyline.
- Steam rises from sidewalk gratings and manholes wherever OpenStreetMap shows
  a subway tunnel under the street (`src/steam.js`). Only some vents steam at a
  time, thinly, with more of them in cold weather.
- New York pigeons, all year: flocks strut with a head bob, peck and coo on the
  sidewalks. They edge away as you walk up, burst into the air if you keep
  coming (or sound a horn), and land down the block. Stand still and they stay
  (`src/pigeons.js`; pictures: `scripts/pigeon-shots.mjs`).
- Times Square: more than 200 moving screens. Posters for the shows really on
  Broadway come from Wikipedia's theater table, checked twice a day, with a
  built-in list for offline play. Real headlines from The New York Times or
  ABC News run on the ticker and refresh every ten minutes. Other screens show
  the maker's own projects (`maps/heroes.webp`, built by
  `scripts/hero-sheet.sh`), this game, its GitHub, the open-source tools it
  uses, the real lottery jackpots and a few made-up products
  (`src/broadway.js`, `src/news.js`, `src/posters.js`). There is also colored
  light on the street, shops under the screens, red steps you can climb, café
  chairs and a crowd of up to 190 people (`src/times-square.js`,
  `src/spectaculars.js`, `src/adverts.js`, `src/crowd.js`; pictures:
  `scripts/landmark-shots.mjs times`).
- New Year's Eve in Times Square, every year by the local clock. Several signs
  count down from December 24. On the 31st the avenue closes to cars at
  midday and about 15,000 people fill it by six. The ball drops in the last
  minute while every sign counts, then come five minutes of fireworks,
  confetti and Auld Lang Syne. A fast clock slows to real time for the moment.
  Sky & weather has a button that jumps to 11:58 PM (`src/new-year.js`,
  `src/throng.js`, `src/fireworks.js`, `src/party-sound.js`; pictures:
  `scripts/landmark-shots.mjs eve`).
- The Statue of Liberty on Liberty Island, sculpted in code from the
  measurements of the National Park Service: 93 m from the ground to the torch.
  Two layers of folded cloth, a crown with 25 windows, the tablet, the gilded
  flame, her granite pedestal and the star of Fort Wood. Floodlit at night.
- The Oculus at the World Trade Center: white steel ribs, two wings and a
  skylight, on a stone plaza among glass towers (`src/oculus.js`).
- New York City Subway: 242 underground stations on 23 lines, with stairs at the
  real entrances (moved to the nearest clear sidewalk). Walk down, board, ride to
  the next stops and come up in streets that load on the way. Elevated stations
  are not built; trains pass them. Data: `maps/nyc-subway.json`, made from MTA
  open data by `scripts/subway-data.mjs`; pictures: `scripts/subway-shots.mjs`.
  The lines are real; the exact vent spots are not mapped anywhere.
- Embedded offline districts: Washington, DC (National Mall, Metro) and
  Tipton, Iowa.
- Road trips between towns (planner), driving to another town mid-trip.

## Roads, traffic and terrain
- Right-hand-lane autopilot traffic with signals, stop signs, turns,
  parking; drive, walk and drone modes; vehicles you can borrow or own.
  Cars take no damage, and traffic joins and leaves out of sight.
- Real hills wherever you travel: ground heights from Mapterhorn arrive with the
  streets, level from kerb to kerb, with the surrounding country on the horizon.
  Bridges hang between their two ends. Without a connection, or with Terrain set
  to Level, the town plays as before
- The drone flies on past the loaded streets, up to 12 km high. `src/aerial.js`
  draws the country around it in three rings, 26, 100 and 400 km wide, from
  coarse map tiles and real heights, plus every building of the loaded town as a
  plain block. Streets load again wherever it comes down slowly.
  `scripts/drone-check.mjs` flies it.
- Boats on mapped water (`src/boats.js`, `src/hulls.js`, `src/wake.js`): five
  kinds, your own from any shore, and traffic that keeps to deep water, clear of
  bridges, buildings and ice. `scripts/boat-check.mjs` sails them.
- Boats follow the rules of the place (`src/boat-rules.js`): a table of national
  park and city rules, each with its source, says which water allows motors, only
  paddles, or no boats. Without a rule the size of the water decides. Kayaks,
  canoes, rafts and inflatables come out by day, in season and in fair weather.
  Night, snow, wind and storms send them home. `scripts/paddle-check.mjs` looks.
- Trips to far towns follow the whole way (`src/guide.js`): coarse map tiles
  become a grid of distances by road, so a route never ends at the water because
  that is the nearest point. Tunnels connect the streets at their two mouths
  (`src/tunnels.js`); you drive in, and come out at the other end.
- The Golden Gate Bridge (`src/golden-gate.js`), built from its mapped outline,
  at its real height, and visible for miles. `scripts/gate-check.mjs` drives
  across it and through nearby tunnels.
- Simulated flights between real airports cross every sky (`src/flights.js`).
- Terrain from surveyed elevation where present, gentle seeded relief
  elsewhere; terrain mesh blends to non-bridge road heights (cut/fill), so
  roads sit in the landscape. Bridge decks only where OSM says a
  real bridge is, never from `layer` alone, never by default. A bridge over a
  street or railroad clears it by 6.9 m; over water its height follows its span,
  so creek bridges stay low. Streets meeting a raised corner climb to it on
  solid ground. Heights are solved over the whole road network, so stacked ramps
  each clear the one below and slopes stay drivable. A building lower than the
  deck does not stop a car on it, and leaving a bridge over one puts you back on
  the road. Exit and speed signs stand on their own road's level; billboards and
  distance signs only where nothing passes overhead (`src/clearance.js`,
  `scripts/sign-check.mjs`). Guardrails open where ramps join, stand on any
  road raised more than 1.5 m, and are solid: a car slides along them and nobody
  leaves a raised road sideways (`src/rails.js`, `scripts/rail-check.mjs`). `node scripts/bridge-check.mjs` measures this
  in real towns, `scripts/bridge-drive.mjs` drives known hard interchanges, and
  `scripts/bridge-shots.mjs` takes pictures.
- Sidewalks, curbs, paint and crosswalks never lie on another street's asphalt
  (`src/curbs.js`): whole corners, one crosswalk across each arm, slivers
  between turn lanes paved, traffic circles and squares left alone.
- Lane cross-sections (lanes, parking bays, sidewalks, ramps) shared by
  paint, parking and traffic.

## Buildings, businesses and signs
- Procedural buildings: houses (gabled/hip, shingle/metal, wood/brick/stone
  styles), shops, diners, cinemas, banks, schools, civic blocks, farms.
- Real brand facades/signs for mapped chains (grocers, pharmacies, fuel,
  restaurants, banks) drawn on canvas tiles.
- Signage families: town signs, speed-limit signs, green distance signs to
  the three nearest towns (unit-aware), exit/gore signs, lottery jackpot
  billboards, fuel price pylons, bank LED clock/temperature signs,
  camera (flock/ALPR) poles at real OSM locations.
- Street furniture: lamps with night glow/pools, benches, bins, hydrants,
  mailboxes, bike racks, notice boards, produce stands, power lines,
  fences, bus-stop and parking details.
- Painted bays on parking lots. The ones closest to a building are accessible
  bays, one for every 25, with a striped aisle and a sign on a post.

## Vehicles
- Cars, pickups, wagons, vans, taxis, roadsters, tractors, combines,
  horses/cows (livestock), the Mall Trolley; your own car persists and
  travels with you.

## People and character
- NPC townsfolk with routines, conversations and encounters.
- Character builder: name, presentation, build (to Heavier), skin, hair
  colour/style (short, swept-back, long, bun, bald, cap), beard (full,
  stubble, clean-shaven), eyes, jacket, trousers. Default look is Chris's
  photo preset (also one tap in Character: "Use Chris's look (photo preset)").

## Wildlife
- Regional, seasonal birds and lizards, pooled and culled beyond ~340 m
  (nothing tracked district-wide): egrets, herons, spoonbills, ducks and
  geese at water; parakeets, grackles and pigeons in towns; robins,
  sparrows, cardinals, crows; small lizards in warm months. Birds fly in
  from out of view, land, forage, then relocate or depart, decoration,
  not tracked individuals.
- **Who lives where**: `src/fauna.js` has one line per animal: region, land, how
  many per square kilometer, herd, hour, season. `src/fauna-life.js` turns it into
  what you may meet at a place, and the birds near you follow it. `docs/wildlife.md`
  shows the table. `node scripts/fauna-tally.mjs --check` compares it with
  published totals.
- **Animal crossing signs**: yellow deer, moose and open range cattle signs beside
  through roads in woods and farmland, only where the table says these animals live.
- **Anytown Zoo** (Showcase Park east grounds): regional exhibit habitats
  with SKU signs, wetland shore, Florida aviary garden, interior
  woodland, prototype aviary (stork, flamingo, osprey, bald eagle display
  models), reptile garden (green anole), farm paddock (horse, cattle).
  Clicking a sign opens the species case: taxonomy, range, migration,
  habitat, diet, conservation status and live/prototype status in-game.
  The registry (`src/animals.js`, AT-Z-###) is the single source both the
  wildlife sim and zoo signs read; prototypes graduate to wild behaviour
  as they earn it. Animals are exhibits, not map destinations: the
  destination list carries one Anytown Zoo entry.
- **Falls Park, Sioux Falls**. Choose the park in the F2 destination list
  or use `?falls`. The walkable footbridge links both banks. Choose a view,
  scrub the sun from afternoon through sunset, switch between fine and coarse
  water cells, or pause the water separately. September 30 at 6:18 PM CDT
  gives a clear path for the reflected sun. High quality supports up to
  3840 × 2160 drawing pixels on compatible displays. The three spillways,
  pink quartzite, visitor tower and former powerhouse are a compressed
  study based on the [city park map](https://www.siouxfalls.gov/files/assets/public/v/3/parks-and-recreation/the-falls/thefallsmap.pdf)
  and [park description](https://www.explorethefalls.org/parks-paths/falls-park).
  The heights, footprints, paths and stream divisions are artistic approximations.
- **Procedural Asset Foundry** (Mill Road warehouse east of Bell Road). On foot
  choose Procedural Asset Foundry from the pause menu or open `?foundry`. Walk up to
  F / DESIGNS and press F. The design floats in front of you as a hologram and
  the controls float around it (`src/deck-computer.js`, `src/deck-hud.js`):
  categories on a wheel at the left, small models along the bottom, measures and
  facts at the right. Typing searches everything. Arrow keys left and right change
  the design, up and down the category, See them all opens a wall of pictures.
  Dragging turns the design, Shift and the arrow keys do, too. Materialize makes it
  solid. For any of the eight inflatables, select Unlit, Lit, Wind or
  Deflated, or watch it inflate in eight seconds and deflate in twelve.
  Switch between day and night on the terminal without changing town time.
  Test drive puts you on a separate Mill Road circuit. F ends
  the drive and restores the same car. Back to the designs reverses the scan. Step away or Esc returns to walking.
  GitHub feedback opens a linked issue or a draft tagged with the SKU.
  The reviewed board can record a contributor handle and PR number
  alongside the issue. Submit a design PR opens GitHub's comparison view.
  Prototype vehicles: the **Jaguar E-Type** (`AT-GA-011`), a 1963
  Lightweight hardtop racer, drawn from scratch in
  `src/larkspur.js`. Top speed is 150 mph; the Marigold's is 107. It exists only in the Foundry until reviewed.
  The Workshop showroom and zoo remain separate destinations.
  Anytown is the
  parallel-dimension twin of Mount Pleasant: it pulls real-world data in
  through its portals, rehearses ideas here where imagination becomes
  geometry, and sends the results to real mapped towns in-game
  and to the GitHub project in the first world, where they get built for
  real. The Foundry is that loop in miniature: search, materialize,
  inspect, report by SKU.
- **Moths at streetlights**: on warm-season nights (May through October, latitudes
  ≤42.5°) a deterministic minority of lamps near you (~35%, nearest
  three swarms) carry a small fluttering swarm orbiting the lamp head.
  Nowhere near every lamp, gone by day and in winter.

## Weather, seasons and nature
- Lightning (`src/lightning.js`) in live thunderstorms and with the weather
  choice Thunderstorm: forked strokes, rare strong bolts, crawlers under the
  cloud and flashes inside it. Tall buildings draw the strokes. Thunder comes
  as late as it does outside, about five seconds for every mile. On some warm,
  dry nights a storm beyond the horizon flickers without a sound (heat
  lightning). Never more than three flashes in a second, and with reduced
  motion one soft glow instead of flicker.
- Live weather (temperature, wind speed/direction, rain, snow, fog, ice)
  with matching sky, precipitation and road/wind effects; flags stream and
  gust with the same wind.
- Tree species by region with bloom windows (cherries at the Tidal Basin,
  dogwoods, redbuds, elms), seasonal colour, snow.
- Holidays: Christmas lights/icicles/rooflines, the Rockefeller Center
  tree and rink in season, jack-o'-lanterns/Halloween, seasonal greetings.

## Water
- Rivers, lakes, canals, creeks, pools and the sea in every town, from the same
  map tiles as the streets (`src/tile-water.js`), with a bed below the surface and
  the far country's water on the horizon. Nobody drives or walks on it; streets,
  causeways and bridges cross it, and a car that ends up in it returns to the
  nearest road. The map shows it too. `node scripts/water-check.mjs` drives at the
  water and checks every bridge over it in real towns.
- Reflecting Pool: below-grade waterline, granite coping, wet inner walls,
  gravel paths and chain fences on both banks.
- Flooded/storm water effects during rain; ponds and showcase park water.

## Washington, DC and monuments
- High-fidelity Lincoln Memorial (packed Blender model): terrace and
  87-step approach, walkable floors/ramps, statue, inscriptions, murals,
  epitaph; collisions throughout.
- Washington Monument: tapered obelisk, 50 state flags in the real 240-ft
  ring animated by live wind, floodlit at night, pyramidion warning lights.
- Vietnam Veterans Memorial: graded Wall path, the verified name directory
  (17 inscription records, rights/verification policy in `maps/WALL.md`),
  name search at the Wall, rubbings, mementos, step ladder; quiet zone.
- White House: measured residence (168 ft frontage) with tetrastyle north
  portico, six-column semicircular south portico and bow, colonnade
  terraces and a simplified West Wing mass; floodlit hero stone with some
  warm-lit windows at night. The demolished East Wing / ballroom under
  construction is not modelled (see the Anytown-assets study sources).
- WWII/Korean memorials, DC War Memorial, Reflecting Pool vista, Tidal
  Basin cherry ring, Capitol/White House/Supreme Court/Libra­ry skyline,
  Smithsonian museums row massing.
- Clicking a hero monument opens its panel and Wikipedia article.

## Transit
- DC Metro: enterable stations (stairs, mezzanine, gates), trains you can
  ride with openable doors, line map, next-train departures, aisle/door
  views; trashy stations (litter, graffiti, spills, dead lights).
- Mall Trolley: chauffeured, lane-keeping, brakes for live obstacles,
  overtakes or tows blockers (your car to the curb; others fined $1,000),
  three timed tours.

## Tours and guide
- Distance-timed itinerary narration (fires by route arc-length so lines
  finish on arrival), landmark cues with computed left/right/ahead,
  road/direction/weather/traffic/news small talk between cues (landmark-led,
  minimal jokes), silent near the Wall.
- On-foot walk guide by proximity with ordered packs; guide only talks
  aboard the trolley or on foot in DC, never in your own car.
- Voices: system TTS kept in sync (sentence-chunked), optional pre-rendered
  PA-filtered clips for walk packs.

## Live data (refreshed, cached, with offline fallbacks)
- Gas prices: live AAA-backed state averages; pump displays (regular
  cream, diesel green) and LED pylons (REG/PLUS/SUPER amber, DSL green)
  in every town and at the Anytown station.
- Lottery jackpots (Powerball, Mega Millions) on roadside billboards in
  participating states; build-time snapshot fallback.
- License plate cameras at the places volunteers mapped, on every piece of map you drive into
  (`src/flock.js`). A pilot of the drone stands there with a controller and a phone.
- Wind turbines and solar farms in their real places, from two public domain lists of the U.S. Geological
  Survey (`src/energy.js`, `src/energy-view.js`, `scripts/energy.mjs`). Turbines have their true height and
  rotor, are seen from up to 15 km, turn with the wind, stop in calm air and storms, and flash red together
  at night. Click one for its facts. Panels fill the true outline of the farm; trackers follow the sun.
- Noon whistle: at twelve the firehouse siren sounds in Anytown and in half of the small towns
  (`src/whistle.js`). High airplanes draw trails, short in dry air and long in damp air. Planes have their true size and place, hide behind buildings, hills and clouds, and wear the colors of their airline (`src/airliner.js`; pictures: `scripts/plane-sheet.mjs`).
- Wikipedia news and on-this-day lines for the trolley driver.
- Live clock/weather where enabled.

## Sound
- Procedural ambience, engines, horns, PA-filtered speech chain, radio
  (live streams), subway/train sounds; all synthesis in code.

## Exploration and records
- Walk/drive/fly anywhere; survey/photography jobs and captures.
- Souvenirs collection (rubbings, mementos, sights) with journal.
- Diary/profile persistence (character, car, collections, recent towns).

## Interface
- **Title and opening**. Play starts a 32-second trip from Main Street to
  Union Depot on the first visit. Skip with Esc or the on-screen button.
  Watch the opening replays it. Reduced motion uses still views. Continue
  opens the latest town in recent places. Refresh returns to play and
  direct links skip the title. Check with `node scripts/title-check.mjs`.
- One menu with Go, You, World, Settings and Help. The shield goes to
  town search, the clock opens weather, and pause reopens the last page.
  Sections stay visible along the left or at the bottom on a phone.
  Search names appears at the Wall. Maps, directions, Wikipedia landmarks,
  flights board; sky/weather controls; view filters (Normal, Pixel,
  ASCII, Cyber, Cinema, 16-Bit), Konami code
  ↑↑↓↓←→←→BA unlocks a jetpack that never runs out of fuel (`src/jetpack.js`); controllers, touch and keyboard.
- View filters apply to the whole scene incl. DC and Metro.

## The Anytown showcase street (prototype canon)
East Main Street, Anytown (north side + park opposite), one of everything:
six house styles, Chase bank with LED time/temp sign, Dale's gas station
with big LED price pylon and priced pumps, full vehicle row (compact,
sedan, pickup, wagon, van, taxi, roadster), sign cluster (speed limit,
distance sign to real Iowa towns, lottery billboard, exit sign, flock
camera), town signs, lamps/benches/bins, and Showcase Park (pond on a
bank swell, paths, benches, lamps, lit flags, trees). New features land
here first, get verified against real references, then generalise.

## Tracking work: SKUs, issues and the board

Borrowed from how game studios run production, shrunk to one person + AI
tools: a living design doc (this file), an asset registry (SKUs), a Kanban
backlog (GitHub Issues + Projects board), issue/PR templates, milestones
for releases, and a Definition of Done. Anytown itself is the in-world
face of the database, the showcase street is the vertical slice where
work is prototyped and verified against references before it spreads.

- **Every trackable object has a SKU** (`AT-B` buildings, `AT-S` signs &
  street furniture, `AT-V` vehicles, `AT-W` water features, `AT-P` props,
  `AT-M` monuments), deterministic from type/name/position (`src/skus.js`),
  so the same object keeps its SKU in every session.
- **Real buildings everywhere:** where the street map has no buildings, their real
  outlines come from Overture Maps while you drive, about 0.5 MB per area in most
  towns and more in big cities. Houses are only made up when that service is unreachable.
- **Town to town:** streets, hills and buildings of the next area load ahead of you,
  so you can drive out of one town and into another.
- **Click a house, get its address:** the panel shows number, street, town and
  ZIP code. It looks up the recorded address in OpenStreetMap and says so.
  Offline it names the probable street from the house numbers nearby.
- **GPS:** any car shows the next cross street and its distance, the turn with
  its street name, and the street, town and state you are in, from real city
  limits. Turns are spoken when sound is on. Turn that off under Dialogue voices.
- **Walk-up reporting:** click any building or hero monument in-game; its
  panel shows the SKU and a "Report this (GitHub issue)" button that opens
  a prefilled GitHub issue (SKU, object, district/coordinates, checklist).
  Submitting needs a free GitHub sign-in; only the repo owner and
  authorized collaborators can triage, assign or merge, the public can
  file and propose, never land changes directly.
- **Labels (created, live on the repo):** `bug`, `enhancement`, `triage`,
  `sku`, `good first task`, `help wanted`, `needs reference`, `prototype`,
  `community`, plus `area:buildings|signs|vehicles|water|wildlife|tours|dc|
  metro|ui|audio|data`. Templates live in `.github/ISSUE_TEMPLATE/`.
- **Roadmap = GitHub Milestones** (live): [v0.1 Canon and Showcase]
  (https://github.com/tweakyourpc/anytown/milestone/1) ·
  [v0.2 Community Contributions](https://github.com/tweakyourpc/anytown/milestone/2) ·
  [v0.3 World Depth](https://github.com/tweakyourpc/anytown/milestone/3) ·
  [v1.0 Public Release](https://github.com/tweakyourpc/anytown/milestone/4).
- **Board (one manual step left):** a GitHub Projects board needs the
  `project` OAuth scope, which the current `gh` login lacks. Either run
  `gh auth refresh -s project` and ask an agent to build the board, or in
  the web UI: Projects → New project → Board, link `tweakyourpc/anytown`,
  rename columns to Backlog / Ready / In progress / Review / Done
  (WIP limit ~3). Issues filed in-world land in Backlog as `triage`;
  anything with a reference photo and Anytown prototype moves to Ready.
- **Community posture:** Anytown is crowd-sourced on purpose. The game
  nudges contribution instead of hoping for it: every object shows its SKU,
  the Contribute & roadmap panel (in-game, Help section) links straight to
  filing, and the showcase park has an IDEAS WANTED board. The standing
  answer to "AI made this" comments: _"Ideas, references, photos and
  direction come from people, players included. AI tools help with the
  structural components under human direction. If you spot something off,
  click it in-game, grab its SKU, and tell us how it should look: that's a
  contribution, and good first tasks are labelled on the repo."_
- **Definition of Done** (in the PR template): SKU referenced, prototype
  visible in Anytown, checked against reference imagery/dimensions,
  lint/test/build green, screenshot attached, this canon updated.

### Showcase SKU registry (Anytown prototype block)

| SKU | Object | Where |
| AT-B-SVK3C | house, gable/shingle/wood (`g--11`) | x 92, z -17 |
| AT-B-OJDSD | house, hip/shingle/wood (`h--11`) | x 113, z -17 |
| AT-B-JNM7P | house, hip/metal/wood (`h--21`) | x 134, z -17 |
| AT-B-IGY8W | house, gable/shingle/stone (`g--01`) | x 155, z -17 |
| AT-B-NS04C | house, gable/wood/wood (`g-w01`) | x 176, z -17 |
| AT-B-4E0MT | house, gable/metal/brick (`g--21`) | x 197, z -17 |
| AT-B-DABBG | Chase bank + LED time/temp sign | x 228, z -17 |
| AT-S-O3HVL | speed-limit sign 35 | x 221, z -6.5 |
| AT-S-9TNVJ | distance sign (Iowa towns) | x 224, z 8 |
| AT-S-MRICS | lottery jackpot billboard | x 208, z 9 |
| AT-S-WWX42 | exit/gore sign | x 240, z -6 |
| AT-S-S694L | flock camera pole | x 214, z -8 |
| AT-S-TAZGM | gas price pylon (Dale's station) | x 28.5, z 1.5 |
| AT-W-Z07GF | park pond | x 165, z 38 |
| AT-S-13BNK | park flag (lit by lamps) | x 140, z 38 |
| AT-S-WAE7H | park flag (lit by lamps) | x 190, z 38 |

## Development
- `npm run lint`, `npm test`, `npm run build` (< budget or it throws).
- Local server: `npm start` (`scripts/serve.mjs`), port 8080 unless `PORT` says otherwise;
  heavy asset work (Blender) needs a graphics card.
- Branch `feature/lincoln-memorial` holds un-merged work; merge to `main`
  and publish `dist/anytown.html` → `docs/index.html` only on go-ahead.

## Famous bridges

- `scripts/bridges/table.txt` lists 77 famous bridges with kit, color, what makes them special and their lights; `sizes.json` holds the published sizes in feet. `scripts/bridges/sheet.py FILE.xlsx` puts them into the to-do spreadsheet.
- The Golden Gate Bridge (`src/golden-gate.js`) and the Sunshine Skyway (`src/skyway.js`) stand at their real place, height and length. Other bridges are drawn from the map alone.
- Skyway: 4.1 miles, spans of 540, 1,200 and 540 feet, masts 431 feet above the bay, 21 yellow stays over each mast, piers every 135 feet on the approaches. The shape of the piers and the places of the ship guards follow photographs, not plans.
- After dark colored lights shine from below its high part. `src/bridge-lights.js` picks them by the day of the year: blue in winter, red, white and blue on national holidays, pink in October, red and green in December and ten more. This calendar is the game's own, not the schedule of the state.

## Sky and time

- Sky & weather sets any date in any year and the local time to the second, with steps of a day, an hour or a minute.
- Sun, moon and planets stand where they stood (`src/heavens.js`). Solar eclipses darken the land and show the corona, lunar eclipses turn the moon red, and meteor showers fall on their nights (`src/meteors.js`). `test/heavens.test.js` compares the eclipses with published times.
- Moments worth seeing travels to a place and time (`src/moments.js`). Next solar or lunar eclipse here searches a hundred years ahead.

## Plants of the South

- Pines have plated bark, brushes of needles, cones, and straw on the ground. Spanish moss hangs from live oaks near the coast from the Carolinas to Texas, and kudzu covers wood edges in the Southeast: green in summer, brown after frost (`src/plant-shapes.js`, `src/vegetation.js`).

## Bald eagle

- The design terminal also shows the sculpted animals that do not walk through the world yet, among them Labradors in three colors.
- Built feather by feather in its real size: 31 inches tall, 7 feet 3 inches across the wings (`src/eagle.js`). It circles on flat wings and lands on the tallest tree around. One lives on a dead tree in the zoo.

## Open country

- Street trees, streetlights, sidewalks and street-name signs end where a town ends (`src/country.js`: fewer than 16 buildings in the squares around a spot).
- Roads carry the traffic typical for their class, some 7 % of a day's cars in an hour, and out of town the cars drive the limit on the signs (`src/traffic.js`, `src/passing.js`). The amounts are typical values, not counts.
- Mapped buildings that stand together become a farm: house, red or white barn, metal sheds and grain bins, with one yard light, sometimes silos, and a windbreak (`src/farm.js`).
- Fields of corn, soybeans, wheat, cotton and hay follow the state and the day of the year: bare soil, green, ripe, stubble. The shares by state are estimates.
- Exit and distance signs stand on the right and face the drivers. A ramp's side is where it leaves the road, not where it ends.
- `1` while flying the drone shows county borders and names from the Census Bureau, with a compass grid every 0.1 degrees.
