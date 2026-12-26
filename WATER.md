# Living water

This fork extends the Falls Park look to any place. It infers water from map data and animates it with fixed palette cycles. No AI or API keys are needed.

## Rebuild

Run `npm run water` to fetch any missing site snapshots and build the game. Run `node scripts/water-snapshot.mjs niagara --refresh` to refetch one site. Add a one-off place with `node scripts/water-snapshot.mjs --add id "Name" lat lon radius step`. Then add a matching entry to `src/water-sites.js` so the menu lists it.

Open `dist/anytown.html?water=<id>`. You can also choose a site from **Famous destinations**. The site ids are `minnehaha`, `niagara`, `horsetail`, `stonefield`, `thors-well` and `otter-rock`. Washington, DC loads its bundled water automatically. Any other place asks OpenStreetMap for water after the town loads, when the browser is online.

Checks: run the build and look at one or two sites in a WebGL 2 browser. Skip the full test suite and repeated browser sweeps unless a change touches shared game logic. Heavy rendering is not part of this pipeline. The water renders live in the browser.

## Everywhere else

Any town without a bundled snapshot takes its water from the `water` and `waterway` layers of the map tiles that also bring its streets (`src/tile-water.js`). It arrives with the first load and with every new area on a drive. The Overpass lookup then only adds falls and fountains. `node scripts/water-check.mjs palmetto chicago` checks it in real towns.

## Data sources

| Source | What it gives | Where |
| --- | --- | --- |
| OpenStreetMap (Overpass, three mirrors) | Water areas, waterway lines, falls (point or crest line), weirs, dams, fountains, coastlines, streets, buildings | `src/water-sources.js` |
| Wikidata | Falls height, width and discharge, converted from feet when needed | same |
| USGS 3DEP | Bare-earth heights in NAVD88. Fetched in 256 px tiles and stitched. US only | same |
| AWS Terrarium tiles | Fallback heights where USGS has no data (Canada at Niagara) | `scripts/water-snapshot.mjs` |
| NOAA CO-OPS | Tide predictions, NAVD88 | `src/water-sources.js` |

House numbers are removed from bundled street data.

## The math (`src/waterworks.js`)

- **Levels.** Lidar flattens water surfaces, so the surveyed height is the water level. Along a waterway the level is the running minimum downstream, because water does not climb. Without a survey, water lies at the datum and the ground eases down to it over 45 m.
- **Flow.** Width comes from OSM tags, else from measuring across the water polygon, else from the class. Discharge is estimated as (width ÷ 4.5)² × a seasonal factor. Velocity comes from Manning's equation with the surveyed slope. The Froude number sets whitewater.
- **Falls.** These are mapped crests (Horseshoe Falls is a line), mapped points, or drops found in the survey. The crest flows at critical depth. The sheet follows a projectile path, so the throw is v₀·√(2H/g). The shader time coordinate is fall time, so highlights accelerate. Spray scales with power, ρgQH.
- **Regulated flow.** The 1950 Niagara Treaty sets the flow by date and hour. About nine tenths goes over the Horseshoe.
- **Ice.** Cold comes from live weather, the site's temperature or a latitude climatology. Still water freezes first. Fast water and big falls resist. Small falls become ice curtains with an open core.
- **Sea.** OSM coastlines have the sea on the right. Joined, clipped and closed along the district edge, they become an ocean at the tide level, with swell rolling toward the nearest shore.
- **Tide pools.** Sandstone slabs are guessed as strata noise on the survey. Priority flood fills every hollow between the tide and high water.
- **Sea well.** Thor's Well is a ring-shaped fall pouring inward. An 11 s surge clock pours, thins and spouts.
- **Viewpoints.** These are worked out from each fall: dry ground downstream facing it, and its brink.

## Shader (`src/river.frag`)

| Tag | Surface |
| --- | --- |
| 44 | Falling sheet. Ice curtain when cold. Surge timing when blue < 0.3 |
| 45 | Whitewater |
| 46 | Foam fan |
| 50 | Water surface, uv = velocity (m/s), param = whitewater. Flow-mapped with two phases. Rain rings, ice, snow glints |
| 52 | Spray. Lit toward the sun, with a rainbow at 40.4-42.3° from the antisolar point |

Falls Park (tags 43 and 47) is unchanged.

## Known limits

- Bare-earth surveys remove bridges, so streets cross rivers at water level.
- Niagara's Canadian side uses coarser global heights.
- Thor's Well radius and depth are estimates.
- Tide is fixed at the opening moment.
- Hardware frame rate and GPU output are unverified.

## Photo looks

Colours and motion from trip photos (Living-Photo.html) fold into the water palette. See LOOKS.md.
