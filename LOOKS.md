# Living looks: from a photo to the game

A look is the colour and motion of a place, taken from a trip photo, in a few
hundred bytes. The game never receives the photo. This note is the contract
for anyone (person or AI) adding one.

## Making one

1. Open `Anytown-assets/Living-Photo.html` in a browser. It works offline.
2. Choose a photo. Press **Suggest water and leaves**, then paint: Falling
   water, Still water, Leaves, and Erase over people. The suggestion is a
   starting point. Thin or leaning falls usually need painting by hand.
3. Set each area's speed, direction, colour cycling and steps until the photo
   looks alive.
4. Pick the place and press **Save look for the game**. Put the file in
   `maps/looks/<site id>.json` (the id from `src/water-sites.js`) and rebuild
   with `node scripts/build.mjs`.

## Format (`anytown-look/1`)

```json
{"format":"anytown-look/1","strength":0.75,
 "rows":{"fall":["#4d5a64", "... 8 colours dark to bright"],"still":[],"leaves":[]},
 "motion":{"fall":{"rate":1,"mode":"forward","steps":32,"blend":0.6},
           "still":{"rate":0.6,"mode":"pingpong","steps":32,"blend":0.4},
           "leaves":{"rate":1}}}
```

- **Rows.** Each row has eight colours: the painted pixels are sorted by
  brightness and each eighth is averaged. Any row may be missing.
- **Mode.** `forward`, `reverse` or `pingpong`. Ping-pong rocks the pattern
  forward and back, which suits surge, tide pools and lapping water.
- **Blend** (0 to 1). How much the cycle snaps to `steps` colours: 0 glides,
  1 is the hard flicker of 8-bit colour cycling.
- **Strength** (0 to 1). How far the photo's colours replace the defaults.

## How the game folds a look in

`src/looks.js` builds a 256×8 palette strip whenever the light changes, and
`src/river.frag` reads it.

| Row | Used by | Default | With a photo look |
|---|---|---|---|
| 0 | falling sheets (44) | dark → teal → pearl | mixed with `rows.fall` by strength |
| 1 | foam (45, 46) | teal → pearl | unchanged |
| 2 | flowing water (50) | grade × ½ applied to its own colour | unchanged |
| 3 | lakes and ponds (43, 47) | dark → blue | unchanged |
| 4 | spray (52) | pale grey | unchanged |
| 5 | flowing water (50) | unused | `rows.still`; alpha = strength |

The math:

1. **Normalise, don't copy the light.** Photo stops are scaled so the
   brightest stop matches the game's brightest water: fall stops to the luma
   of pearl, still stops to 1.1 × the luma of blue. The look keeps the place's
   hue and contrast, and the game's sun does the lighting.
2. **Time-of-day palette.** Every row except 2 is graded in this order:
   - golden hour: ×(1.12, .96, .80) by `evening × .35`
   - blue hour: ×(.72, .82, 1.22) by `dusk × (1 − day) × .5`
   - night: ×(.60, .70, .95) by `night × .5`
   - overcast: toward grey by `cloud × .45`
   - cold: ×(.90, 1, 1.10) by `chill × .3`

   Row 2 holds the grade of white, halved, and the shader multiplies by 2.
3. **Cycling.** `motion[row] = (rate, mode, steps, blend)` drives
   `cycle(address, speed)` in the shader. Ping-pong is
   `t = |2·fract(t/4) − 1| × 2`. Sea worlds default row 2 to ping-pong.

On a clear day with no look, the strip reproduces the shader's original
constants, so Falls Park and other sites keep the look Chris approved.

## Adding more without growing the code

- A new place needs only `maps/looks/<id>.json`.
- A new kind of motion (tide pool shimmer, snow drift) is a new row in
  `looks.js` plus one `look(row, x)` call in the shader branch that draws it.
- Leaves are saved but not used yet. The tree shader in `world.frag` could
  read them the same way.
- Keep the photos, GPS and file names out of `maps/looks`. The format has no
  field for them.
