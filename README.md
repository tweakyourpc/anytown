# Anytown, USA

![Anytown, USA: the Golden Gate Bridge at dusk, midnight in Times Square, the hills of San Francisco, a boat at sunrise, and a cow you can ride](docs/hero.jpg)

**Real America, remixed, in one offline HTML file.**

**[Play it in your browser](https://tweakyourpc.github.io/anytown/)** (Chrome recommended) · **[Watch the trailer](https://tweakyourpc.github.io/anytown/trailer.mp4)** (1:30)

**[Enter the Procedural Asset Foundry](https://tweakyourpc.github.io/anytown/?foundry)** on Mill Road.
Press F at the F / DESIGNS computer. Pick a category, compare the finished
preview with the wireframe, then select **Materialize**. Take a car around
the test circuit or see how an inflatable holds up in the wind. Use **Browse
more** to clear the floor. GitHub feedback includes the selected design's SKU.

Anytown is a small American town you can explore from orbit down to boot
leather. Then you open the map, type the name of a real place, and drive there.
The streets come from OpenStreetMap, the sky over your head is tonight's real sky,
the weather is the weather outside right now, the radio plays real local stations
and planes cross the sky between real airports.

Drive over the Golden Gate Bridge, then send the drone up 39,000 feet to look
back at it. Take a boat out for the sunrise. Stand in Times Square at midnight
on New Year's Eve. Ride a cow.

There is no wanted level, no wallet and no score. Neighbors remember you, ask
small favors and point you somewhere worth seeing. The point is to look around.

The whole game is one file of **9,699,035 bytes** (6,571,859 bytes with
gzip): the renderer, characters, cars, chain-store signs, music, the Washington,
DC sample, the National Mall, Times Square, the New York City Subway, waterfalls,
and the housing data that gives every US city its own kind of homes.

The first release, on December 13, 2026, did it all in **2,902,130 bytes**
(1,766,062 with gzip), before New York and most of the landmarks. That's about
the size of one phone photo.

What works today is in [FEATURES.md](FEATURES.md), and what's coming is in
[ROADMAP.md](ROADMAP.md).

## What makes it different

### The real world is the input

- **Any town in the US.** Search a place and it downloads as a playable district
  as you drive into it: your real main street, your real interstate exit, with
  chain stores that look like themselves.
- **Real hills.** Streets climb and drop with the land, from the Bradenton
  riverfront to the steep blocks of San Francisco. Rivers, bays and the sea lie
  where they belong.
- **It knows where you are.** The GPS names your next turn, the next cross street,
  the town and the county. Click a house for its street address, where the map
  has one.
- **Live weather.** If it's raining there, it's raining here. Ten conditions,
  from fog and ice to snow cover and a tornado that will absolutely pick up a cow.
  National Weather Service alerts appear in game.
- **The real sky.** The sun, the moon's phase and the stars are computed for the
  date and place you're standing in.
- **Local radio.** Tune real stations near you. Drive out of range and the signal
  fades into static, then scans for the next station.
- **Real flights overhead.** Live aircraft through a shared relay, or a recorded
  "typical day" pack that needs no connection at all.
- **All 64 national parks.** **Places to explore** in the menu sorts parks,
  landmarks and towns by region and shows which have more detail so far. Most
  parks are early versions: the land, rock, trees and lodges of the region, and
  plaques by the road that open Wikipedia. 86 famous sights stand in them as
  first versions or as wire models with a sign that says Coming soon, and no
  place is finished.
- **Every country's own flag.** Paris flies the French one, Kyoto the Japanese.
- **Wikipedia on the street.** Press L for nearby landmarks, or click any building
  to identify it, with Wikipedia where it's linked and a Read aloud button.

### A town that lives

- **Neighbors who know your name.** People remember how you've treated them, ask
  small favors and keep a journal of the ones you've done. Nothing is
  wallet-shaped.
- **Seasons and holidays.** Houses decorate themselves for Halloween and the
  winter holidays, each household on its own schedule. Come back after sunset
  to see what that pile of fabric in the yard turns into.
- **Plates that match the state.** Licence plates follow the state you're
  driving in.
- **77 chain-store signs drawn in code.** No logos are downloaded; every sign is
  vector-drawn and shared across storefronts.
- **A character builder** for build, skin, hair, eyes and clothes, with real
  skeletal rigs and walk cycles.

### Every way to get around

- Drive the Mazda (its rear camera shows on the nav screen), a pickup, a tractor
  or a combine, ride a horse or, yes, a cow.
- Harvest actual rows of corn.
- Launch a drone, fly survey missions and record sites worth visiting.
- Fly the drone out over the bay and across counties, up to 39,000 feet, over
  real hills, coasts and city lights. Open a portal wherever you like and step
  out on the nearest road, car and all.
- Take a **boat** out from the shore, among sailboats, cruisers and trawlers, and
  watch the sun rise or set over the water. Where a national park bans motors you
  get a **canoe, kayak or raft**, and Crater Lake stays empty, as in real life.
- Cross the **Golden Gate Bridge**, drawn from its mapped measurements: towers, cables, truss,
  trestles and the arch over Fort Point.
- Rise into **Orbit**, a God's-eye view. Press it again to go higher.
- Walk down to a **DC Metro** platform, board through the sliding doors and
  take a window seat. Watch the station fall away and the tunnel lights pass.
- Step through a **portal**: physical rings you walk, drive or fly through to
  jump between places and cities. A ring opens beside you, and a same-city hop
  sets you down on clear ground near the pin, even when the pin is inside its
  building.

### Five ways to see it

Switch the whole world between **Normal, Pixel, ASCII, Cyber and Cinema** at any
moment.

### Small on purpose

- **One file.** Open it in Chrome and play. Anytown, Washington, DC and a bundled
  small Iowa town map work offline.
- **Polite by design.** Every request goes through one gate: at most four at a
  time per host, with backoff that honors `Retry-After`. Map tiles are cached for
  14 days and a newer map is looked for once an hour, weather refreshes at most every 15 minutes, coordinates are rounded and
  the game never asks for your GPS.
- **Procedural everything.** People, cars, buildings, crops, trees and the score
  are generated, not shipped as assets. The same seed always builds the same
  neighbor.
- **Survey-based sample.** A Sarasota County sample is built from county GIS
  address points and building footprints, USGS 3DEP terrain and real I-75
  mileposts.

## First drive

- You start in Anytown. Talk to Marv outside the hardware store.
- **WASD** moves or drives. **F** talks, enters or exits. **Space** brakes. Drag
  to look, **V** changes camera.
- **O** rises to Orbit (WASD pans, Space/C change height).
- **Esc**, then **Places to explore**, takes you to a national park or a landmark.
  Stop at a plaque and press **F** to read it.
- **F2** opens **Choose a town**. Search a town and pick a result to download it.
  **M** opens directions; **Road trip** queues several towns.
- **X** hides all buttons and the map for a clear view, and brings them back.
- **Y** launches the drone. **G** starts a survey and records a site within
  32 m, at 20 to 170 m altitude. On a downloaded map the drone has no limits:
  **Space** climbs, height adds speed, and **T** opens a portal to the nearest
  road below for you and your car. Over open water it leads onto a boat.
- **F** at the water's edge launches a boat, and near a shore it lets you off
  again. Your car meets you there. Settings, **Sky** has sunrise and sunset on
  the water.
- **P** opens Flights. **L** lists nearby Wikipedia landmarks. **B** pins the
  Mazda's rear camera.
- **Esc** opens settings: **Explore** is the default; **Walk & drone** removes
  cars entirely (or open the game with `?walk=1`).

## Ride the DC Metro

Choose **F2 → Ride Metro · Smithsonian entrance** or open the game with
`?metro=smithsonian`. You start on the sidewalk facing the National Mall
entrance. In the offline Washington district, **M → Nearest Metro** pins the
closest entrance on your map.

1. Hold **W** down the stairs. Wait for the train at the yellow strip.
2. Walk through an open door, then release **W**. **F** can guide you to a
   door. The first train across from the stairs goes to Federal Triangle.
3. Press **E** to sit by a window or stand up. Drag to look around or use
   **V** for the aisle and platform doors. **N** enables sound.
4. Press **F** while moving to walk off at the next stop, then **W** to
   climb the stairs. You can also walk off yourself while the doors are
   open, or stay aboard for more stops.

Press **M** on the platform to choose a service. The next train has to
pull in before you can board. On board, **M** shows the line, your position
and where you can change trains. For example, ride from Smithsonian to
Metro Center and change for the Red Line to Union Station.

The offline district includes 19 stations on parts of six lines. Trains
turn back at the district ends. [OpenStreetMap](maps/OSM-ATTRIBUTION.md)
supplies the tracks, stops and entrances. Each station uses one entrance,
adjusted where needed to fit the street. The underground halls, stairs,
trains and timetable are modeled for the game. Even elevated stations use
the underground layout.

## Anytown Lights

On December 24 and 25, take a slow drive down Mill Road. Try **Esc → Sky &
weather → Local date**, then compare **Noon** and **Evening**. The event uses
the district's calendar and works offline. **Dusk** puts you near sunset.
Some neighbors start early, others wait up to 45 minutes, and some leave
everything off. Wind moves the fabric and severe storms can shut blowers down.

Visit the **Anytown Workshop** at Bell and Mill or select it from **Esc** in
the starting town. Press **F** at Customer Service or beside a holiday display.
Try all eight inflatables in daylight, after dark or in wind. The floor sample
leaves the world clock alone. **Experimental Technologies** offers an evening
tour for five minutes of active play, repeatable for free. Pause menus and
hidden tabs stop the timer. On the two holiday dates there is no time limit.
End the tour from the HUD to return to the current sky and season.

| Add to the game URL | Visit |
| --- | --- |
| `?foundry` | Procedural Asset Foundry |
| `?workshop=1` | Customer Service |
| `?sku=AT-SL-001` | Snowman display |
| `?preview=holiday-inflatables` | Interactive showroom |
| `?event=anytown-lights` | Evening tour |

These links open a guest session. **Explore Anytown** returns to regular play.
**Copy link** shares only the product SKU on the project's Pages URL.
Every showroom Marigold is free to drive. GitHub feedback is voluntary.

### Maintaining the community board

[community.json](docs/community.json) is the live example. Increment the integer
`revision` with each edit and keep `version` at 1. Supply up to eight plain-text
announcements (36 characters per title and 108 per message). After community
review, add `anytown-lights` or `sculta-stop` to `releases` to make a trial
permanent. Keep prior releases in that list for new players. Votes never grant
or revoke access. Leave `feedback` empty until a real issue exists. Each entry
is keyed by SKU with an integer `issue` number and optional verified `votes`.
Omit unknown counts. Run `node scripts/sku-issues.mjs` to audit links offline.

The game reads the adjacent JSON on the web, caches valid updates for six
hours and keeps the last valid copy if a refresh fails. Downloaded files use
cached or bundled news. Rebuild to refresh the embedded copy. No account,
API key or scheduled job is required.

## Make a place better

Know a park, a bridge or a building that deserves more?
[Suggest it](https://github.com/tweakyourpc/anytown/issues/new?template=place.yml),
or build it yourself. **[PLACES.md](PLACES.md)** is the recipe: how the Golden Gate
Bridge, Times Square and the National Mall were made, and how to add a place that
people recognize and that weighs almost nothing.

## Play it locally

Play at [tweakyourpc.github.io/anytown](https://tweakyourpc.github.io/anytown/), or download [`docs/index.html`](docs/index.html) and open it in Chrome. It's the whole game.
Search, map extensions, live weather, landmarks beyond the offline pack and radio
need a connection. New local-file profiles start with manual weather. Choose
**Live at game location** under **Sky & weather** to opt in.

To build: Node 22, `npm ci`, `npm run build`, then open `dist/anytown.html`.
`npm run lint` and `npm test` run the local checks; the optional Playwright checks
need Chrome. Run `node scripts/browser.mjs lights` after building to check the
showroom, guest saves and tour timer. Run `node scripts/browser.mjs metro`
for the Smithsonian to Federal Triangle walk and ride. Add `touch` for
the phone layout and virtual stick. Set `ANYTOWN_GPU=1` for the Chromium
EGL test path on a GPU worker. A release build uses `PORT= npm run build`.
Copy `dist/anytown.html` to `docs/index.html` and verify with `cmp`.

Live aircraft need the small local server: on a host with portbroker, run
`PORT=$(portbroker get --name anytown-web) npm start` and press P. It listens on
all interfaces and is meant for local use. Projected traffic needs no server.

`node scripts/hero.mjs` takes new pictures in the game and remakes the graphic
at the top of this page.

### Flights: simulated, live and projected

- **Simulated flights** are on by default and work anywhere. They follow real
  routes between real airports, but none of them is a real flight.
- **Live flyovers** come through the local server, which checks adsb.lol every
  45 seconds for a rounded map position and shares one snapshot among nearby
  players.
- **Projected traffic** replays recorded ADS-B tracks by time of day. It's not
  live, and the panel says so. Record a pack with
  `node scripts/record-flights.mjs 27.2988 -82.448 --minutes 1440`, then rebuild.

### Offline landmarks

`node scripts/landmarks.mjs 27.2988 -82.448 10` bakes short Wikipedia extracts
into `maps/landmarks.json` for the next build. Extracts are CC BY-SA 4.0 and
link to the full article.

## Audio tours

Choose Ride Metro at Smithsonian, press J for Tour Guide and N for sound, or use Sound & radio. [Walk the two stops or contribute a landmark](TOURS.md).

## Characters in Blender

Game characters are seeded procedural figures (`src/people.js`) with a real bone
rig. Export any of them and render them locally, unlimited, with identical
characters in game and film:

    node scripts/export-character.mjs --id town7 --speed 1.1
    blender -b --factory-startup -P scripts/apply-pose.py, characters/town7.glb characters/town7.pose.json
    blender -b --factory-startup -P scripts/studio.py, characters/town7.glb characters/town7.pose.json --preset orbit --out renders/town7-orbit

`studio.py` lights the figure, keys the walk cycle, flies an orbit, hero push-in,
FPV spiral or portrait camera, and writes PNGs plus an MP4.

## Credits and thanks

Anytown stands on the work of a lot of generous people.

- The proportions of the horses were measured on two models from Sketchfab, both
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): "Horse Rigged(Game Ready)" by abhayexe and
  "Title Midnight, Rigged & Animated Western Horse" by Hoodbooger420. The game contains no part of them.

- **Engine:** [Three.js](https://threejs.org/), Mapbox Vector Tile and Point
  Geometry, pbf and esbuild. License notices ship inside the HTML. Sky, article
  lookup and aircraft work draw on [Vertex City](https://github.com/tweakyourpc/vertex-city)
  under its [MIT license](VERTEX-CITY.md).
- **Maps:** [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
  (ODbL), [OpenFreeMap](https://openfreemap.org/) and
  [OpenMapTiles](https://openmaptiles.org/). See the
  [Washington attribution](maps/OSM-ATTRIBUTION.md),
  [Tipton metadata](maps/tipton.json) and [Sarasota sources](maps/SARASOTA.md)
  (Sarasota County GIS and USGS 3DEP).
- **Hills:** ground heights by [Mapterhorn](https://mapterhorn.com/) and its
  [sources](https://mapterhorn.com/attribution/). Hanging a bridge between its
  ends, and real terrain under a mapped town, are ideas from
  [TerraBake](https://github.com/OldSlash/TerraBake) by Aleksandr Bogdanov (MIT).
  No TerraBake code or data is included.
- **New York subway:** station, entrance and route data from [MTA open data](https://www.mta.info/open-data). Not affiliated with or endorsed by the MTA.
- **Homes and businesses:** housing age and type by census tract from the U.S.
  Census Bureau (American Community Survey 2022, packed in `maps/us-homes.bin`),
  and building use and height from FEMA's USA Structures. Both are public U.S.
  government data. This product uses Census Bureau data but isn't endorsed or
  certified by the Census Bureau.
- **Buildings OpenStreetMap lacks:** [Overture Maps Foundation](https://overturemaps.org/)
  (ODbL 1.0), which combines OpenStreetMap contributors, Microsoft Global ML
  Building Footprints, Google Open Buildings and Esri Community Maps.
- **Flags:** [Flagpedia](https://flagpedia.net/) (public domain), loaded from flagcdn.com.
- **Addresses, countries and city limits:** OpenStreetMap contributors through
  [Nominatim](https://nominatim.org/) and [Photon](https://photon.komoot.io/)
  (ODbL 1.0), and the Census Bureau's TIGERweb.
- **The live world:** [Open-Meteo](https://open-meteo.com/) and
  [GeoNames](https://www.geonames.org/) (CC BY 4.0), the National Weather
  Service, [adsb.lol](https://www.adsb.lol/) (ODbL 1.0), Radio Browser, and
  Wikipedia and Wikidata contributors (CC BY-SA 4.0).
- **Jaguar E-Type prototype:** creative direction by tweakyourpc, with
  code written by AI (Claude) at their direction. Styling was inspired by
  [1963 Jaguar E-Type Lightweight](https://sketchfab.com/3d-models/none-dee1eae5e83641d3b3740048ef5f78ac)
  by outpiston on Sketchfab. No mesh or textures from that model are used.
  Anytown is not affiliated with or endorsed by Jaguar.
- **Trailer and art:** cut and finished in ArtCraft's FilmCraft, with
  establishing shots in [Blender](https://www.blender.org/), the byte counter in
  [Manim](https://www.manim.community/), narration by Kokoro-82M, and FFmpeg
  throughout.

Thank you to everyone who builds in the open.

## License

Anytown's own code and artwork are free to use under the [MIT license](LICENSE).
Third-party libraries, map data and article text keep the licenses listed above.
Brand names and logos belong to their owners.

## Privacy

Progress and preferences stay in browser storage. Network features send search
terms or rounded game coordinates to the providers above, including the map area
you visit to FEMA's building service on ArcGIS, to Overture Maps for building
shapes and to the Census Bureau for city limits. Clicking a building sends its position to an OpenStreetMap address search
(Nominatim, or Photon when that is busy). Near a border or abroad, the map position
is looked up there too, to find the country, and its flag comes from flagcdn.com. The game never requests
device GPS. Optional speech recognition may send audio to the browser's speech
service.

## Status

Early build. No landmark or park is finished: some are recognizable, others are
little more than the map. Niagara Falls does not look right yet and is being rebuilt. The road graph is for play, the renderer can pause briefly while it
swaps districts, and there's no large-scale load test yet. Phone layout and touch
onboarding still need work on real devices.
