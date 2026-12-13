# Anytown, USA

![Anytown at sundown](docs/hero.png)

A fork of [Ditchlight County](https://github.com/tweakyourpc/ditchlight-county) with the
parole storyline removed: no wanted level, no arrests, no pulses, just a living
American town you can explore from orbit down to boot leather, built from real map
data, real radio, real weather and real flight paths, remixed into a place that
feels familiar but fictional.

Start in **Anytown**, a fictional heartland town, where a short welcome walks you
through the basics. Then open the map, pick a real place in the US, and watch it
download as a playable district, your real I-75 exit, your real main street,
with chain stores that look like themselves. Outside the US may unlock later;
the flavor stays American for now (right-hand traffic, imperial units, local radio).

[**Play the local edition**](https://github.com/tweakyourpc/anytown#local-play) ·
[Parent project: Ditchlight County](https://github.com/tweakyourpc/ditchlight-county/)

## First drive

- F2 opens **Webber Street · Sarasota Springs** and **I-75 · Bee Ridge Road · Exit 207**. Use **Sky & weather** to choose a local date and Evening. [Sample sources and limits](maps/SARASOTA.md).
- You start in Anytown with a teal hatchback, $85 and neighbors who know your name. Talk to Marv outside the hardware store, or open **Work** for a first gig: deliveries, harvest runs, fares and drone surveys.
- WASD moves or drives. F talks, enters or exits. Space brakes. Drag to look, V changes camera, **O rises to Orbit** (top-down God's-eye; WASD pans, Space/Ctrl change height). B checks the Mazda's rear camera on the dash screen.
- Press F2, search for a town and choose a result to download a map. M opens directions. Use **Road trip** to queue towns on a downloaded map. Take over any time.
- Press L in a real town to read nearby Wikipedia articles, offline pack copies where available (see below).
- F5 launches the drone. V switches between phone and full feed. G starts a survey and records a site within 32 m, at 20-170 m altitude.
- Esc opens settings. **Explore** is the default; **Walk & drone** removes cars entirely.

## Flights: live and projected

Open **Flights** (P) for two skies:

- **Live flyovers** need the local game server (below). The server checks adsb.lol every 45 seconds using a rounded map position and shares one snapshot among nearby clients, so upstream load stays tiny.
- **Projected traffic (typical day)** replays recorded ADS-B tracks by time of day. It works in the single-file edition and on static hosting, with zero live requests. It is *not* live data, delays and diversions are not reflected, and the panel says so.

Record or refresh a projected pack (one request per 45 s, polite by design):

    node scripts/record-flights.mjs 27.2988 -82.448 --minutes 1440
    # writes maps/flights-pack.json; run it on a homelab host for a full typical day

Rebuild afterwards so the pack embeds in the single file (`npm run build`).

## Offline landmarks

Wikipedia previews normally fetch on demand (cached 24 h). For a fully offline
feel, bake a district pack of short extracts at build time:

    node scripts/landmarks.mjs 27.2988 -82.448 10
    # writes maps/landmarks.json; embedded by npm run build

Entries appear in the landmark list without any network. Extracts are
(c) Wikipedia contributors, CC BY-SA 4.0; each links to the full article.
Re-run monthly to refresh.

## Local play

Download the [standalone HTML](https://github.com/tweakyourpc/anytown/raw/main/docs/index.html) and open it in Chrome. Anytown and Washington, DC are built in. Searching for Tipton also offers a bundled map. Online search, map extensions, landmarks (beyond the offline pack) and radio need a connection.

For development use Node 22, run `npm ci` and `npm run build`, then open `dist/anytown.html`. Run `npm run lint` and `npm test` for local checks. The optional Playwright checks need Chrome.

Live aircraft require a server. On a host with portbroker, run `PORT=$(portbroker get --name anytown-web) npm start`, then visit the address printed by the server and press P. The optional server listens on all interfaces. The aircraft layer asks for a rounded map location and estimates motion between reports. The shared relay is intended for local use. Projected traffic needs no server.

## Data etiquette

Most games simulate the real world; this one *inputs* it and lets you play inside
the remix. To keep that polite, no IP bans, no hammering free services:

- Map data comes from OpenFreeMap vector tiles (never Overpass at runtime), bounded per district and cached locally for 14 days.
- Every browser request goes through one gate (`src/polite.js`): max 4 concurrent per host, exponential cooldown on 429/5xx honoring `Retry-After`.
- Weather (Open-Meteo) refreshes at most every 15 minutes and after moving >5 km. Radio Browser station lists are cached; streams play direct from each station.
- Aircraft positions come only through the shared relay (rounded 0.1° cells, 40 s shared snapshots, one upstream call at a time), or from the projected pack, which makes no requests at all.
- Coordinates sent anywhere are rounded; the game never requests device GPS.

## Characters in Blender (the local studio)

Game characters are seeded procedural figures (`src/people.js`): the same id
always builds the same person, skin, hair, clothes, build, with a real bone
rig and gait. Export any of them and render locally, unlimited, no credits:

    node scripts/export-character.mjs --id town7 --speed 1.1   # glTF + pose keyframes
    blender -b --factory-startup -P scripts/apply-pose.py, characters/town7.glb characters/town7.pose.json
    blender -b --factory-startup -P scripts/studio.py, characters/town7.glb characters/town7.pose.json --preset orbit --out renders/town7-orbit

`studio.py` lights the character from its own vertex colors, keys the walk
cycle, flies a camera preset (orbit / hero push-in / fpv spiral / portrait),
and writes a PNG sequence plus MP4 when ffmpeg is available. On a GPU host
(legion) frames render in well under a second; CPU Eevee is slower but works.

This is the owned, offline alternative to credit-based AI video tools for
*this* game's look: exact character consistency (seeded, zero drift), true 3D
assets you can re-angle and re-pose forever, and identical characters in game
and film. It will not do photoreal human video, nothing local at this scale
does, but for stylized low-poly people it is strictly more capable where it
counts: iteration cost is zero and every render is reproducible.

## Data and credits

- [Three.js](https://threejs.org/), Mapbox Vector Tile and Point Geometry, pbf and esbuild. License notices ship inside the HTML. Sky, article lookup and aircraft work draw on [Vertex City](https://github.com/tweakyourpc/vertex-city) under its [MIT license](VERTEX-CITY.md).
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL, [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). See [Washington attribution](maps/OSM-ATTRIBUTION.md) and [Tipton metadata](maps/tipton.json).
- City search uses [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api) and [GeoNames](https://www.geonames.org/) under CC BY 4.0. Nearby articles use Wikipedia contributors under CC BY-SA 4.0 and Wikidata. Each excerpt links to its article.
- Radio Browser lists third-party streams. Station coordinates approximate tower positions. Flight observations come from [adsb.lol](https://www.adsb.lol/) under ODbL 1.0. Availability varies.
- Progress and preferences stay in browser storage. Map tiles use a bounded local cache. Network features send relevant search terms or game coordinates to providers. The game never requests device GPS. Optional speech recognition may send audio to the browser's speech service. Voice quality depends on installed voices.

The road graph is for play. Long trips use local road segments toward each stop. The renderer may pause briefly when swapping districts. This is an early fork, with no large-scale load test yet.

## Walking and checkpoint notes

Select **Esc → Play mode → Walk & drone** or open the game with `?walk=1`.
F5 flies, T walks below the drone, F2 opens the Webber Street sample.
Explore defaults to Light traffic. Off removes ambient traffic. In the Mazda,
select Driver and use B to preview the backup camera on the nav screen.

Forked from Ditchlight County `f2fa2b2`. The parent game (with its parole
storyline) is frozen and still published separately; Anytown is the sim-first
line: God's-eye exploration of real places, remixed. District hitches, phone
layout and natural character variation remain open polish items inherited from
the parent. Run `npm run build`, copy `dist/anytown.html` to `docs/index.html`
and run the quality gate before publishing.
