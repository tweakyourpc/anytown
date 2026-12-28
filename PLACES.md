# How to build a place in Anytown

This is the recipe for making a real place look right in the game: a park, a bridge, a building, a beach or a whole square. Follow it from top to bottom. You need Node 22, a text editor and a browser.

**Only have an idea?** [Suggest a place](https://github.com/tweakyourpc/anytown/issues/new?template=place.yml). A name and two good links are enough.

- [The short version](#the-short-version)
- [What you get for free](#what-you-get-for-free)
- [How the famous ones were done](#how-the-famous-ones-were-done)
- [Step by step](#step-by-step)
- [A starter file](#a-starter-file)
- [Small and believable](#small-and-believable)
- [Sources and licenses](#sources-and-licenses)
- [Check your work](#check-your-work)
- [Send it in](#send-it-in)

## The short version

1. Go there in the game first. See what the map already gives you.
2. Write down the three things people recognize the place by. Build those and nothing else.
3. Get real measurements. Size and outline matter more than detail.
4. Draw it with code in one file of its own, `src/<place>.js`. No pictures, no 3D files.
5. Add it to the list in `src/handmade.js` and to the menu in `src/places.js`.
6. Take the same picture as a well-known photo, and compare.
7. Run the checks and open a pull request.

Delicate Arch was made this way. It is 51 lines and adds about 1 KB to the game. Read [`src/delicate-arch.js`](src/delicate-arch.js) next to this guide.

## What you get for free

Do not build these. They come from open data, everywhere:

| What | Where it comes from | Code |
| --- | --- | --- |
| Streets, buildings, names, paths | OpenStreetMap | `src/tiles.js` |
| Hills, cliffs, the horizon | Open elevation data | `src/heights.js`, `src/land.js` |
| Rock layers, sand, lava, meadow colors | Land cover and the region | `src/wild.js` |
| Forests, cactus, redwoods, Joshua trees | Land cover, region and height | `src/woods.js` |
| Lakes, rivers, sea, tides | Map, plus USGS and NOAA for special sites | `src/tile-water.js`, [WATER.md](WATER.md) |
| Boats, paddlers and the rules for them | Park and city boating rules, season, weather | `src/boat-rules.js` |
| Plaques beside park roads | Wikipedia articles near the road | `src/plaques.js` |
| Timber and stone park lodges | Buildings inside a national park | `src/styles.js` |
| Sun, stars, weather, night, seasons | Date, time and position | `src/sky.js` |
| The right flag | The country you are in | `src/nation.js` |

If something is wrong in **every** place, fix it in these files. One fix there helps every town on Earth, and that beats a patch for one spot.

## How the famous ones were done

Each one took a different road. Pick the one closest to yours.

| Place | The idea | What it costs, zipped |
| --- | --- | --- |
| **Golden Gate Bridge** `src/golden-gate.js` | A table of measured points, and small functions that place beams along it | 4 KB |
| **Times Square** `src/times-square.js`, `src/spectaculars.js` | Rules that find the right walls, plus five pieces placed by hand | 11 KB of code, 513 KB of ad artwork |
| **National Mall** `maps/dc-monuments.json`, `src/props.js` | Simple stacked shapes for the skyline, one detailed model for the Lincoln Memorial | 3 KB for the whole skyline, 1 MB for the offline map, 1.8 MB for the Lincoln Memorial |
| **Horsetail Falls** `src/water-sites.js` | Survey data for the ground and a simple model of the falling water. The same approach did not work for Niagara, which is being rebuilt | 130 to 180 KB per site |
| **National parks** `src/wild.js`, `src/woods.js` | One set of rules for all 64 | 5 KB for all of them |
| **Delicate Arch** `src/delicate-arch.js` | One outline, traced from measurements, wrapped in rock | 1 KB |

### Golden Gate Bridge: measure, then repeat

- **Start with real numbers.** The two towers sit at their mapped coordinates, 1280 m apart. The road follows 26 measured points, and a smooth curve joins them.
- **Work in the bridge's own directions.** Along, across and up. One function turns that into map positions, so the drawing code never sees latitude or longitude.
- **Let loops do the work.** A tower is a short list of leg sections, four crossbeams and some ribs. The cables, hangers, lamps and railings are loops.
- **Copy what makes it that bridge.** The legs step in as they rise, every face has a raised strip, and the color is International Orange. Those three carry the likeness.
- **Two levels of detail.** The large parts always show. The small parts show only from closer than 3.2 km.
- **It has to work.** You can drive over it, you cannot drive through a tower, and the GPS knows the road on it.

### Times Square: rules first, hand work last

- **Rules make the crowd.** Code looks at every mapped wall that can be seen from Broadway or Seventh Avenue and stacks screens on it. Nobody placed them one by one.
- **Hands make the stars.** Only the pieces everyone knows have fixed positions: One Times Square with its ball, the round corner screen, the block-long screen, the stack over 47th Street and the red steps.
- **Clear the way.** Mapped buildings that overlap are cleaned up. Street trees that would hide the screens are left out.
- **Light is the material.** At night the screens light the ground. One shader draws them all.

### National Mall: near and far are different jobs

- **From far away, only the outline counts.** The Capitol and the Washington Monument are a footprint and a few heights, stacked. The Monument takes 62 short lines of data.
- **From close up, spend on one thing.** People climb the Lincoln Memorial and walk inside, so it has a detailed model, real steps, walls you bump into and floors you stand on.
- **Do this last, if ever.** That one model costs as much as 1,000 places like Delicate Arch. Ask in an issue first.

## Step by step

### 1. Set up

```sh
git clone https://github.com/tweakyourpc/anytown.git
cd anytown
npm ci
npm run build
```

Open `dist/anytown.html` in Chrome. That one file is the whole game. Build again and reload after every change.

### 2. Look at what is there

Open the menu, then **Search a town or address**. Coordinates work too, such as `38.7435, -109.4993`. Walk around, fly the drone, and note:

- What already looks right?
- What is in the way? The map often has a plain block where the landmark should be.
- Where would a visitor stand?

### 3. Choose three things

Look at ten photos by different people. Write down the three things that are in all of them. For Delicate Arch:

1. The thin waist in the left leg.
2. The right leg that spreads into a wide foot.
3. The flat cap that sticks out over the top.

Everything else can wait.

### 4. Measure

Find the height, the width, the coordinates and the direction it faces. Wikipedia, official drawings and the map are usually enough. To read an outline from a photo, take one known height as your ruler and count.

### 5. Draw it

Copy the [starter file](#a-starter-file). All sizes are metres. `x` goes right, `y` goes up and `z` comes toward the visitor.

These tools do most of the work (`src/mesh.js`):

| Tool | Draws |
| --- | --- |
| `f.box(x,y,z, w,h,d, material)` | A block around its middle |
| `f.cyl(x,y,z, r,h, material, sides, topRadius)` | A column, a cone or a drum |
| `f.tube(from,to, r, material)` | A pipe or cable between two points |
| `f.ball(x,y,z, rx,ry,rz, material)` | A dome or a boulder |
| `f.prism(points, y,h, material)` | Any floor plan, pulled up |
| `f.loft(rows, material)` | A rounded shape with a different size at each height |
| `f.face([a,b,c,d], material)` | One flat piece, for everything else |

A material is a color and a kind: `surface('#b5432e',K.stone)`. The kinds are listed at the top of `src/mesh.js`. The game adds grain, weathering, rain, snow and shadows by kind. `lit('#ffd9a0')` glows at night.

### 6. Put it on the map

In `src/handmade.js`, import your file and add it to the list:

```text
export const handmade=[delicateArch,yourPlace]
```

The settings it understands:

| Setting | Meaning |
| --- | --- |
| `name` | Its name |
| `at` | Latitude and longitude of its middle |
| `yaw` | The direction its front faces, in radians. 0 is south, `Math.PI/2` is east |
| `build(far,near)` | Draws it. Put the large shape in `far` and small parts in `near` |
| `solids` | Boxes one cannot walk through: across, front, width, depth, height |
| `clear` | No trees or bushes within this many metres |
| `replaces` | Removes the map's plain buildings within this many metres |
| `stand` | Where a visitor starts on foot: metres across and in front. Leave it out if a road leads there |
| `reach`, `detail` | How far away the large shape (2500 m) and the small parts (250 m) still show |

Very large landmarks, seen from many kilometres away, need their own setup. Follow `src/golden-gate.js`.

### 7. Put it in the menu

Add one line to the table in `src/places.js`:

```text
2|landmark|M|Utah|Delicate Arch|38.74373,-109.49963|*|=|You start on foot, where the trail ends.
```

From left to right: region, kind, time zone, state, name, arrival point, stars, Wikipedia article and a note for the visitor. `=` means that the article has the same name. The arrival point should be a road with a view, or the spot from `stand`.

The stars compare places with each other. They do not say that a place is finished, and no place is. Players choose by them, so when in doubt, leave one out:

| Stars | Badge | Means |
| --- | --- | --- |
| none | Early version | The map and the land are there. What people come for is missing or looks wrong |
| `*` | Taking shape | You can tell where you are. A lot is still simple or missing |
| `**` | Most detailed so far | Its main sights are built by hand. There is still more to do |

The famous sights of the national parks label themselves, in the list and on a sign where you arrive:

| Label | What it means |
| --- | --- |
| Coming soon | Nobody is building it yet. A wire model shows where it will stand and how big it is |
| In progress | Somebody is on it. The wire model stays until the first round is done |
| Phase 1 complete | A first simple version stands there |
| Phase 2 complete | A model made for it stands there |
| Phase 3 complete | That model is a good one. It can still get better |

They are listed with their position and size in `src/sights-data.js`, and `src/sights.js` draws the first versions.
To take one on, open an issue with its name. The sheets in `scripts/shapes/jobs` say what each one needs.

## A starter file

Save this as `src/example-light.js` and change it. A test builds this exact code, so it works as it stands.

```js
// Example Light: a 24 m lighthouse on a stone base.
import {K,lit,pane,surface} from './mesh.js'

const white=surface('#e8e4d8',K.stone),red=surface('#9c2f26',K.metal),stone=surface('#8d8578',K.stone)

function build(far,near){
  // The base reaches 2 m into the ground, because ground is never level.
  far.cyl(0,-.5,0,5,3,stone,16)
  // The tower gets narrower toward the top.
  far.cyl(0,10,0,3.2,18,white,20,2.1)
  far.cyl(0,19.3,0,2.9,.6,red,20)
  far.cyl(0,21,0,1.6,2.8,pane(),10)
  far.ball(0,21,0,.6,.9,.6,lit('#ffe9b0',1.4))
  far.cyl(0,23.2,0,2,1.6,red,10,.1)
  // Small parts, only drawn when someone is near.
  for(let i=0;i<20;i++){
    const a=i/20*Math.PI*2
    near.box(Math.sin(a)*2.8,20.1,Math.cos(a)*2.8,.06,1,.06,red)
  }
  near.box(0,2.1,3.05,1.1,2.2,.3,red)
}

export const exampleLight={
  name:'Example Light',at:[43.6231,-70.2079],yaw:Math.PI/2,
  clear:9,solids:[[0,0,8,8,20]],
  build
}
```

## Small and believable

The whole game is one file, and a build over 7,372,800 bytes zipped fails. `npm run build` prints the size, so note it before and after. A place should add **less than 5 KB**.

**What makes a place believable, in this order:**

1. **Outline.** Squint. If the dark shape against the sky is right, you are most of the way there.
2. **Size.** Use real metres. Stand next to it in the game and look up.
3. **Position.** The right spot, facing the right way, on the real ground.
4. **Color.** Two or three close shades beat one flat color. Take them from a photo in soft light.
5. **Edges.** A slight step, a strip or a shadow line catches the light and hides how simple the shape is.
6. **Detail.** Last, and only where a visitor gets close.

**What keeps it small:**

- Write numbers and loops. Never paste long lists of points.
- Use `random('some name')` from `src/math.js` for uneven stone. The same name always gives the same result, so nothing needs to be stored.
- Build one part and repeat it.
- Do not add image files, fonts, 3D models or libraries.
- For signs or panels, draw on the shared texture with `book.tile(...)`. `src/plaques.js` shows how.

**Mistakes everyone makes:**

- The feet float on a slope. Let the base reach a few metres into the ground.
- Two surfaces in the same place flicker. Keep them 2 cm apart or more.
- It looks right at noon only. Check it at 6 PM and at 11 PM.
- One can walk through it, or gets stuck beside it. Fix `solids`.

## Sources and licenses

- Draw from measurements and from what you see. Do not copy someone else's 3D model.
- Look at any photo you like, but only add a photo to the repository if you took it or its license allows it.
- Map facts come from OpenStreetMap. If the map is wrong, fix it at [openstreetmap.org](https://www.openstreetmap.org). Every map in the world gets better, and so does the game.
- Text comes from Wikipedia, with its link and license. The game adds both on its own.
- No logos. That includes the National Park Service arrowhead.
- Write your sources in a comment at the top of your file. Your code is shared under the [MIT license](LICENSE).

## Check your work

```sh
npm run lint
npm test
npm run build
node scripts/places-check.mjs "Delicate Arch"
```

The last one opens the game, picks the place from the menu like a player would, and reports what it finds. Use the names from `src/places.js`. With `SHOTS=pictures` in front, it saves a picture of each arrival. Without any name it visits all 64 national parks.

To take a picture from an exact spot, describe it in a file such as `views.json`:

```json
{"arch":{"at":[38.7435,-109.4993],"eye":[38.74373,-109.49963,3],"aim":[38.743517,-109.499341,7],"ground":true,"hour":16,"fov":60}}
```

```sh
ONLY=shots VIEWS=views.json SHOTS=pictures node scripts/hero.mjs arch
```

`eye` is where the camera is and `aim` is what it looks at: latitude, longitude and metres above the ground. Choose the spot of a well-known photo and put the two side by side. **This is the best test there is.** Then take one at night.

Both picture scripts use Playwright's browser. Install it once with `npx playwright install chromium`.

## Send it in

1. Make a branch, for example `place/delicate-arch`.
2. One place per pull request.
3. Do not include `dist/` or `docs/index.html`. They are rebuilt for each release.
4. In the pull request, write:
   - the three things you chose in step 3,
   - your sources,
   - the zipped size before and after,
   - your picture, a night picture, and a link to the photo you compared with.

Improving a place that is already there is just as welcome. Start with one marked **In progress** in the game.
