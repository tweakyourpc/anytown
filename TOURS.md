# Add one Washington attraction

Claim a spot with the attraction issue template. Check open claims and existing IDs first. Fork and clone the repository, create a branch and run these commands from the root with Node 22.

```sh
npm ci
npm run packs -- new my-stop "Your Name"
npm run packs -- import my-stop examples/marker.obj
npm run packs
npm run preview
```

Open the printed file URL in Chrome. It starts outside Smithsonian with a live coordinate readout. The orange pyramid should be left of the stairs. The import step demonstrates replacing geometry. Use your own OBJ and replace the starter credits, location and shape before submitting. You can also copy [the starter folder](examples/marker), rename it and change its ID. Only submit `attractions/washington/my-stop/manifest.json`. Keep the folder name stable after release.

To try the example without scaffolding, run `npm run preview -- --demo`. This adds the example marker to that build. Use plain preview for your own pack to avoid overlapping pyramids. Reload after rebuilding. The standard `npm run build` excludes examples.

## Try the walk

Press N for sound and J for Tour Guide, or tap the radio and choose Tour Guide. Sound starts muted each launch. The guide setting and tour selection persist when local storage works. Choose **Smithsonian to the Wall** for ordered stops or **Explore freely** for independent triggers. From the initial view, hold Shift+D for about four seconds to clear the stairs, then Shift+W for about 70 seconds. The second caption appears east of the monument. Continue west and northwest to the memorial in silence. No new Wall model is required.

Replay repeats the current cue. Skip closes it. Guide off stops narration immediately. Each stop fires automatically once per page session. Reload to start again. If you only see captions, check dialogue voice and volume, install a local browser voice for the language and press Replay. The guide never selects an online voice. Metro and other dialogue take precedence.

## Version 1 manifest

Use [Smithsonian](attractions/washington/smithsonian/manifest.json) for narration only. Copy its text and sources into a visual pack for both. Remove visual for narration alone or remove text and order for a silent landmark.

* Set version to 1 and city to washington. Use a lowercase ID starting with a letter, then letters, digits or hyphens, up to 48 characters. Each folder contains exactly one regular JSON file. No links, scripts, external asset paths, textures or Blender projects.
* Anchor x and z are metres east and south of the map origin, each from −2300 to 2300. Walk to the spot in preview to read them. Radius is 2-150 metres. It controls narration. Visuals use existing tile distance and terrain fitting. They add no collision. Leave paths, portals and stairs clear.
* Provide author, license and references for all work. Credit every creator and retain required notices. Only contribute work you have permission to redistribute. Use original wording and HTTPS sources for facts. An original visual can use ["original"]. Reviewers must verify sources and rights manually. Reference links are data and never fetched by the guide.
* Text needs an en fallback, up to 280 characters per language. Add keys such as es or fr-CA. The browser locale, base language and English are tried in order. Write one short observation and a useful direction. Leave the Wall quiet. Validation reserves 210 metres around (−1743, −118) beyond each narration radius.
* Optional mode accepts walk or drive. The shared trigger also accepts trolley and transit for future callers. Metro currently suppresses tours. Direction uses the player's yaw in degrees from +Z toward +X (0 south, 90 east, 180 north, 270 west), with a 45 degree tolerance. Omit it for either approach.
* Optional priority from 0 to 10 favors higher values. Unique positive integer order places a cue in the single ordered walk. Leave it out for free exploration only. The guide searches up to five times per simulation second with a 12 second cooldown and 8 metre exit margin.

## Blender to the street

1. Use metric units, one metre per unit. Center the base at world origin with the pivot there. Apply rotation and scale. Remove hidden faces, merge duplicates, simplify and triangulate. Recalculate normals outside.
2. Export selected static mesh as Wavefront OBJ with Y up and −Z forward, scale 1. Turn off materials and animation. Use positive absolute indices. UVs and normals are ignored. The converter accepts v and triangular f records and ignores groups, smoothing, normals and UVs. It never runs the file.
3. Import using the command above. The inline visual has vertices as XYZ triples and faces as zero-based index triples. Set color to one #RRGGBB value. Yaw rotates local +Z toward +X in degrees (−360 to 360). Scale is 0.01-10. Offset moves the base vertically by −2 to 5 metres. If the model floats, inspect the exported origin before changing offset. If faces disappear, check winding. Split or simplify geometry in Blender if validation fails.
4. Check both directions in daylight, walk away and return. Inspect captions at a narrow width. Compare build bytes before and after. The existing renderer batches nearby triangles, evicts old tiles and disposes geometry on district changes. The offline HTML carries compact data for all packs and parses the city list on entry.

Limits per folder are 16,384 file bytes, 512 vertices, 512 triangles, one flat material and 40 metres per scaled axis from the pivot. The marker measures 344 compact JSON bytes, five vertices, six triangles and one color. The narration examples measure 389 and 419 compact bytes. The first city allows 64 packs and 131,072 compact bytes total. The existing five-floppy build limit still applies.

## Submit

Run `npm run packs`, `npm test` and `npm run build`. For the browser smoke test with Chrome installed, run `node scripts/tour-walk.mjs` after building. It advances the QA clock and writes screenshots under dist. Submit your single folder with the linked claim, rights, sources, measurements and screenshots. PR validation has read access only. Maintainers regenerate docs/index.html from a clean PORT-empty production build for release and run the repository gate.
