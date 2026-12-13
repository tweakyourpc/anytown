# Anytown, USA, trailer script

Runtime ~70 s. Voice: warm, unhurried American narrator, contractions welcome,
no announcer voice. Recorded with Kokoro (local, on legion), lines are
written the way a person talks, with pauses marked by commas and line breaks.

## Shot list

| # | Time | Picture | Voiceover | On-screen text |
|---|---|---|---|---|
| 1 | 0:00 | Blender: high orbit over Anytown at dusk, descending to Main Street | "Most games invent a city and then work hard to make it feel real. This one…" |, |
| 2 | 0:07 | Game: Main Street at golden hour, slow street-level drift | "…starts with the real one. Anytown is a small town that doesn't exist, built out of a place that does. Same streets, same stores. Familiar, but not quite yours." | ANYTOWN, USA |
| 3 | 0:20 | Game: same corner cycling Normal → Pixel → ASCII → Cyber → Cinema | "Same street, six ways of seeing it. Including the one that might become your favorite." | NORMAL · PIXEL · ASCII · CYBER · CINEMA |
| 4 | 0:32 | Game: rain at night (wet neon), cut to snow in the morning | "When it rains, the town goes dark and glossy. When it snows, it goes quiet. And the sky over your head is the sky over the real town it's drawn from. Right now. Tonight." | REAL WEATHER · REAL SKY |
| 5 | 0:46 | Game montage: locator HUD over a drone orbit; radio station name; click a plane; Metro ride Smithsonian → Union Station | "The radio plays actual stations from wherever you're standing. The planes overhead are actual flights. Ask someone on the street where to go. Or just hop the Metro." | LIVE RADIO · LIVE FLIGHTS · REAL TRANSIT |
| 6 | 0:59 | Blender: pull back from Anytown, cut to Monument orbit at dusk | "One file. Under three megabytes. And the whole country is a search box away." | 2.7 MB · NO ACCOUNT · WORKS OFFLINE-ISH |
| 7 | 1:05 | Game: ASCII night walk down Main Street, credits roll | "Made with Three.js, OpenStreetMap, OpenFreeMap, the National Weather Service, adsb.lol, Radio Browser, Wikipedia… and a handful of generous open-source projects, all named in the credits. Thanks for stopping by Anytown." | credits (below) |
| 8 | 1:12 | End card over ASCII street | (music out) | ANYTOWN, USA, Explore the real country, remixed. |

## Credits roll (shout-outs)

- Three.js: rendering
- OpenStreetMap contributors (ODbL) · OpenFreeMap · OpenMapTiles, the places
- Mapbox Vector Tile + PBF: tile decoding
- esbuild: the whole game in one file
- Open-Meteo + GeoNames: search and live weather
- National Weather Service: live alerts
- adsb.lol (ODbL): aircraft positions
- Radio Browser: station directory
- Wikipedia & Wikidata contributors (CC BY-SA): landmark stories
- Vertex City (MIT): sky, wiki and aircraft foundations
- Blender: character studio and establishing shots
- Sarasota County GIS (sample district data)
- National Weather Service: alerts

## Production notes

- Blender shots: `scripts/export-district.mjs` → `scripts/blender-distill.py`
  on legion (GPU Eevee). Massing blockout on purpose, the game footage
  carries the detail.
- Game clips: Playwright captures of the real build (qa harness), so rain,
  snow, ASCII and HUD shots are the actual shipped renderer.
- Music: tiny procedural Americana loop generated locally
  (`scripts/trailer-music.py`), no samples, nothing to license.
- Voice: Kokoro TTS on legion, reviewed at 1.0×; re-record single lines
  rather than re-rolling whole takes.
