![Ditchlight County, a small town at sundown](docs/hero.png)

[**Play Ditchlight County**](https://tweakyourpc.github.io/ditchlight-county/) · [Watch the 60-second trailer](https://tweakyourpc.github.io/ditchlight-county/trailer.mp4)

Cash has $85, a teal hatchback and a job waiting outside Walt’s supply store. Take the red pickup to the mill, earn a neighbor’s trust, or drive until the next town comes into view.

The game builds its streets, storefronts, characters, vehicles and soundtrack in the browser. Start in Cedar Hollow, USA, a fictional town, or search for a real place. A WebGL 2 browser is required.

## First drive

- F2 opens **Webber Street · Sarasota Springs** and **I-75 · Bee Ridge Road · Exit 207**. Use **Sky & weather** to choose a local date and Evening. [Sample sources and limits](maps/SARASOTA.md).

- Walk or drive with WASD. F talks, enters or exits. Space brakes. Drag to look and use V for the camera. B checks the Mazda’s rear camera.
- Press F2, search for a town and choose a result to download a map. M opens directions. Use **Road trip** to queue towns on a downloaded map. The route updates as you travel. Use local signs and take over if you encounter a dead end.
- Press L in a real town to read nearby Wikipedia articles. R controls voices, music and radio. N enables audio. Choose a reply by hand or use the optional speech button where supported.
- F5 launches the drone. V switches between phone and full feed. G starts a survey and records a site within 32 m, at 20-170 m altitude.
- Esc opens settings. Explore is the default. Action adds arcade pulses with Q or a tap on a person or vehicle. People can be injured, cars can break down and arrests can cost money and work.

## Local play

Download the [standalone HTML](https://github.com/tweakyourpc/ditchlight-county/raw/main/docs/index.html) and open it in Chrome. Cedar Hollow and Lower Manhattan are built in. Searching for Tipton also offers a bundled map. Online search, map extensions, landmarks and radio need a connection.

For development use Node 22, run `npm ci` and `npm run build`, then open `dist/out-on-parole.html`. Run `npm run lint` and `npm test` for local checks. The optional Playwright checks need Chrome.

Live aircraft require a server. GitHub Pages hosts the static edition. On a host with portbroker, run `PORT=$(portbroker get --name out-on-parole-web)` and `npm start`, then visit the address printed by the server and press P. The optional server listens on all interfaces. The aircraft layer asks for a rounded map location and estimates motion between reports. The shared relay is intended for local use.

## Data and credits

- [Three.js](https://threejs.org/), Mapbox Vector Tile and Point Geometry, pbf and esbuild. License notices ship inside the HTML. Sky, article lookup and aircraft work draw on [Vertex City](https://github.com/tweakyourpc/vertex-city) under its [MIT license](VERTEX-CITY.md).
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL, [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). See [Manhattan attribution](maps/OSM-ATTRIBUTION.md) and [Tipton metadata](maps/tipton.json).
- City search uses [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api) and [GeoNames](https://www.geonames.org/) under CC BY 4.0. Nearby articles use Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and Wikidata. Each excerpt links to its article.
- [Radio Browser](https://www.radio-browser.info/) lists third-party streams. Station coordinates approximate tower positions. Flight observations come from [adsb.lol](https://www.adsb.lol/) under ODbL 1.0. Availability varies.
- Progress and preferences stay in browser storage. Map tiles use a bounded local cache. Network features send relevant search terms or game coordinates to providers. The game never requests device GPS. Optional speech recognition may send audio to the browser’s speech service. Voice quality depends on installed voices.

The road graph is for play. Long trips use local road segments toward each stop. The renderer may pause briefly when swapping districts. This is an early public build, with no large-scale load test yet.

## Walking and checkpoint notes

Select **Esc → Play mode → Walk & drone** or open the game with `?walk=1`.
F5 flies, T walks below the drone, and F2 opens the Webber Street sample.
Explore defaults to Light traffic. Off removes ambient traffic. In the Mazda,
select Driver and use B to preview the backup camera on the nav screen.

The previous published checkpoint is `a04879d`. For further work, branch from
the current version. Check Webber on foot, drone landing and both steering
directions in reverse. Bridge transitions and intersections still need play
testing. Run `npm run build`, copy `dist/out-on-parole.html` to `docs/index.html`
and run `workspace-quality-gate` before publishing.
