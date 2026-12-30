# What's next

Plans for Anytown, USA, in the order we expect to do them. `FEATURES.md` lists
what already works. Last updated December 29, 2026.

The aim: open the game anywhere in the country and know roughly where you are
without looking at the map. The way there is to follow the rules of the real
world instead of decorating each place by hand. If the soil, the climate, the
season and the age of a street are known, the trees, the yards and the animals
follow from them.

## In time for New Year's Eve: midnight around the world

A show in one city for each hour as the new year moves west: fireworks and a
drone show in the sky, and "Happy New Year" in the local language.

- Start with four: the Sydney Opera House and Harbour Bridge, the Eiffel Tower,
  the Gateway Arch and the Golden Gate Bridge. Times Square already has
  its midnight, and the bridge has its first version. It still needs its show.
- Build one show that takes a list (place, local midnight, greeting, colors,
  drone shapes), so a new city is mostly data plus its landmark.
- Add a tour that flies from city to city without waiting an hour for each.
- Done when each city celebrates at its own midnight and the tour plays through.

## 1. The land outside looks like the real one

Measured on December 29 in eight places: 0.4 to 1.1 % of the ground is under
trees. In American cities it is about 39 % on average, from 10 % in North Dakota
to 68 % in Maine. Yards in Tucson are as green as yards in Ohio, and a Florida
marsh is an empty lawn.

- **Trees and shrubs by region.** Live oaks and palms in Tampa, maples and oaks in
  Ohio, a tall pine canopy over Atlanta, palo verde and saguaro in Tucson, spruce
  and birch in Anchorage. Yards, streets, parks and empty land each have their own rule.
- **Ground by climate and season.** Gravel yards in the desert, tan grass in a
  Wyoming October, pine straw in Georgia.
- **Wetlands and mangroves.** Sawgrass, cattails, cypress, and red mangroves on
  Florida's warm, quiet shores.
- *Done when tree cover is within the range of the real place in all eight, no
  trunk stands in a road or a building, and a frame takes at most 1.5 ms longer.*

`node scripts/realism-check.mjs` takes these numbers.

### A busier, brighter Times Square

Seen from the air at night, the signs look right but the streets are too empty
and the towers too dark. These three go together.

#### 1. Fill the streets
- A steady stream of yellow cabs, city buses and pedicabs on Seventh Avenue and
  the cross streets.
- Food carts with umbrellas, lights and steam on the corners.
- More people on the sidewalks and plaza, and some sitting on the red steps.
- Done when the drone view looks busy from 80 feet up, and the avenue still
  closes to cars on New Year's Eve.

#### 2. Light the towers
- Lit windows on the tall buildings that are blank dark walls today, fewer of
  them as the night goes on.
- Colored light on some rooftops and crowns, and red aircraft beacons on the
  tallest.
- Useful in every big city, so build it for all of them, not only New York.
- Done when no large tower near the square is a plain dark wall at 9 PM.

#### 3. Let the signs light the buildings
- Glow from the screens on the walls across the street, changing with the
  picture. Today only the pavement gets it.
- Done when you can tell a red sign from a blue one by looking at the wall
  opposite.

Limits for all three: the frame time in Times Square stays under 10 ms on a
laptop with its own graphics card, nothing flickers when the camera moves, and the built game
stays under its size limit.

### More for city streets

1. **Wet streets at night.** Stronger reflections of the signs in the pavement
   after rain, using the puddles the game already has.
2. **Real shows at their real theaters.** Lit marquees on 44th, 45th and 46th
   Streets, each with the show now playing there. The listings are already
   loaded for the billboards.
3. **Street life.** Costumed characters, a bucket drummer, people taking
   pictures together, and city sound that grows as you walk in.

## 2. Animals that live by rules

The game knows 125 kinds of animals: where they live, in which season, at what
hour and in what numbers. It can draw 45 % of those you should be seeing, almost
all of them by day.

- **One population layer.** The same place, day and hour has the same animals. They
  come and go out of sight and are never copied down from national totals.
- **Families of behavior.** Herds, foragers, climbers, hunters, waders, soaring
  birds, flocks and pets. A new kind needs one line in a table.
- **Day and night, season and migration.** Raccoons and fireflies in Atlanta at
  11 PM, deer at dawn, cranes when they really pass through.
- **They notice you.** Each kind looks up, freezes or leaves at its own distance.
  Hunters chase and their prey gets away. Nobody is ever hurt.
- **The missing ones,** most needed first: gulls, turkey vultures, starlings, dogs,
  ravens, caribou, mule deer, squirrels, elk. Alligators sun on the bank and slip
  in when somebody comes close.
- *Done when Tampa in January, a Florida marsh in summer, a Wyoming ranch in fall,
  Alaska in July, the Arizona desert at dusk, an Ohio suburb and Atlanta at night
  each show the right animals.*

`node scripts/realism-fauna.mjs` counts what is missing. Numbers from a source and
our own estimates are kept apart. Later the same tables can hold other countries.

## 3. Everything stands where it belongs

- Shop fronts face their street and doors open onto the sidewalk.
- Awnings, shop windows, cafe tables, barber poles, parking meters and pub signs
  at the businesses that have them.
- Street clocks in historic downtowns only, such as Sebring and Lake Placid in
  Florida, at most one each.
- Fences along property lines, with a gap for the path and the driveway.
- Building materials and colors by region and age.
- *Done when no tree, lamp, fence or table stands in a road, a doorway or a
  building in the test towns. Today it is 16 lamps in eight places.*

## 4. Bridges from kits, and the landmarks everybody knows

- **Kits.** One each for suspension, cable-stayed, arch, truss and long low bridges.
  Real span, tower height, deck and color go in, the bridge comes out.
- **First:** the Statue of Liberty, which is missing altogether, and the Brooklyn
  Bridge as the first one from the suspension kit.
- **Then:** a better Gateway Arch, the Space Needle, the faces of Mount Rushmore,
  the Hollywood Sign, Hoover Dam with its bypass bridge, and the Seven Mile Bridge.
- *Done when the published sizes are met within 2 %, the roads connect at both
  ends, and each is recognized at a glance from three sides, by day and by night.*

## 5. Getting around and being outdoors

Boats that fit their waters, parasailing off warm coasts, tides, fly fishing, and
the railroads.

### American railroads

Hear a horn two miles off, get stuck at a crossing while a mile of freight rolls
by, and know whose train it is and where the line goes. The rails should be the
real ones, run by the railroads that really run them.

What is there today: one local train on a made-up line in Anytown, crossing
gates and a bell, the Washington Metro and the New York subway. Downloaded towns
already read where open tracks are, but only so that bridges clear them. No real
railroad is drawn and nothing runs on it.

#### What we need to find out first
- **Where the lines run.** The Federal Railroad Administration's *North American
  Rail Network Lines*: every main line, branch and yard track, a U.S. government
  work that is free to use. OpenStreetMap has the exact position of each track in
  a town. The first gives the network and its names, the second the rails you see.
- **Who runs on them.** The same federal data names up to three owners per line,
  the railroads with rights to run there, and passenger service. The six big ones
  are BNSF, Union Pacific, CSX, Norfolk Southern, Canadian National and CPKC. Then
  come Amtrak, the commuter railroads and several hundred regional and short lines.
- **Where they meet the road.** The federal *Crossing Inventory* lists the
  crossings. Check its data dictionary for trains per day, train speed, gates and
  number of tracks. If they are there, each crossing can be as busy as the real one.
- **When passenger trains come.** Amtrak's public timetable data. Check the terms
  of use before any of it goes into the game.
- **What changes.** Union Pacific and Norfolk Southern have asked to merge, and a
  decision is expected in 2027. Owners belong in a small data file, never in code.
- **Names and colors.** Railroad logos and paint schemes are trademarks. Decide
  early: true names in the text, colors close to life, and our own lettering
  instead of copied logos.

#### Build it in this order
1. **The map of lines.** A script turns the federal data into one small file:
   simplified lines, owner, passenger service. Show it as a layer on the map, one
   color per railroad. Click a line to see who owns it, who else may use it, and a
   link to read more.
   *Done when ten lines picked across the country match the federal map, and the
   file is under 1 MB or loads as an add-on.*
2. **Real tracks in towns.** Rails, ties and ballast where OpenStreetMap has them,
   on the real ground, over bridges and through cuts, with yards and sidings.
   *Done when no track floats, sinks or runs through a house in twenty test towns.*
3. **Crossings that work.** Gates, lights, crossbucks and a bell wherever a road
   crosses. Traffic stops and waits, and so do you.
   *Done when no car ever stands on the track as a train arrives.*
4. **Freight trains.** Locomotives and cars built in code: boxcars, tank cars,
   hoppers, containers, autoracks. Long trains that suit the line and its owner,
   with weight in how they start, stop and sound. The horn follows the real
   pattern: long, long, short, long.
   *Done when a train of 100 cars passes and the game stays smooth on a laptop.*
5. **Ride along.** Amtrak and commuter trains stop at real stations. Buy no ticket,
   just step on, take a window seat and get off in the next town.
   *Done when one real route can be ridden from end to end.*
6. **The stories.** Plaques for the golden spike at Promontory Summit, Horseshoe
   Curve, the great stations and the people who built the lines, linked to
   Wikipedia like the other plaques.

#### Start here
**Mount Pleasant, Iowa**, the real town that shares Anytown's spot on the map. The
BNSF main line runs right through it, and Amtrak's California Zephyr stops there.
Take one town and one railroad through steps 1 to 3 before going wider. After
that: Horseshoe Curve in Pennsylvania for the hills, Chicago for the sheer number
of railroads, and Tehachapi Loop in California, where a long train crosses over
itself.

#### Keep in mind
- Family friendly: trains always win, nobody gets hurt. Someone on the track gets a
  loud horn and is moved aside. A plaque says why nobody should try it for real.
- The core stays one small file. National rail data is a good first add-on pack.
- Without a connection, Anytown keeps its own little line.

Sources: [rail lines](https://catalog.data.gov/dataset/north-american-rail-network-lines),
[what each field means](https://railroads.dot.gov/sites/fra.dot.gov/files/2025-03/North%20American%20Rail%20Network%20-%20Lines%20Attribute%20List.pdf),
[crossings](https://catalog.data.gov/dataset/crossing-inventory-data-form-71-current),
[merger review](https://www.stb.gov/news-communications/latest-news/pr-26-23/).

## 6. Fast and small

- A download of about 10 MB at most and a smooth picture on a laptop.
- Only what can be seen is drawn. Animals and plants are pooled and simplified with distance.
- Every larger change is measured in the same eight places before and after.
- Add-on packs, described below.

## 7. Interiors, last

What can be entered today stays. New rooms wait until the outside is much further:
the Oculus, elevated stations, shops and houses.

## Alongside: pictures to keep

A camera in your pocket and one on the drone. Where the real parks ground every
drone, this one may fly, so the view from above Half Dome is yours to take home.

What is there today: museum rubbings and prints can already be saved as a PNG.
The game view itself cannot.

1. **The shutter.** One key and one button, on foot, from the car and in the air.
   The screen clears itself of buttons, there is a click, and the picture slides in.
2. **A viewfinder.** Zoom, level the horizon, choose wide, square or tall, and hold
   the world still while you line it up. Click the clock for a better hour first.
3. **The card.** A thin border with *Anytown, USA*, the place, the local date and
   time and the weather. A plain picture without it is one click away. Where
   the streets come from open maps, their credit is on the picture, as their
   licenses ask.
4. **Keep it or share it.** Save as a file, or use the phone's own share sheet.
   Nothing is uploaded: pictures stay on the player's device.
5. **An album.** The last pictures under *You*, each with a way back to the spot,
   the hour and the angle it was taken from.
6. **Reasons to look.** A quiet list of views worth finding: first light on the
   Grand Canyon, a train on a trestle, all four seasons of one street.

It works when a picture from a phone and one from a computer both come out sharp,
level and credited, and taking one never costs more than a blink.

## Alongside: a mirror for your character

More hair and more clothes, and you see every change on yourself at once.

What is there today: a list of menus under *Character*. You choose, press *Apply
look*, close the page and only then see what you got.

1. **Live preview.** The page opens with your character standing next to the
   choices, in the light of the place you are in. Every click shows right away.
   No *Apply* button and no trip back to the game to check.
2. **Turn and zoom.** Drag to turn, scroll or pinch for the face. Choosing hair or
   a beard moves in close, choosing shoes or trousers steps back.
3. **Pictures, not words.** Small pictures of each hairstyle and garment, and color
   swatches. Arrow keys step through them.
4. **Easy to undo.** *Undo*, *Surprise me*, and *Put it back how it was*. What you see
   when you close the page is what you wear.
5. **More to wear.** New hairstyles, beards, hats, glasses, tops, trousers, skirts and
   shoes, all made by code. Townspeople draw from the same wardrobe, by weather
   and region.
6. **Outfits.** Save a few and switch with one click, or leave it on *Dress for the
   weather*.

Build the mirror first. Every new style is then easier to make and to judge. It
works on a phone too, with the character on top and the choices below.

## Later ideas

- More real local news on billboards, next to the lottery. All of these are free,
  need no key and answer a web page directly (tried 2026-12-28): weather warnings
  (weather.gov), high and low tide (NOAA), river levels and earthquakes nearby
  (USGS), air quality and UV (Open-Meteo), animals seen here this month
  (iNaturalist), bikes left at the dock (city bike shares), the next rocket launch
  (Launch Library), northern lights (NOAA), public holidays (Nager.Date). Gas
  prices need a free key from the EIA, so they would have to come from us.
- Elevated subway stations. Trains pass them today, but they aren't built.
- Add-on packs: the core stays one small file that works by itself, and
  everything else is an optional file with a format version. Washington comes
  first: its map is about 1 MB of the 6.6 MB compressed. Then the waterfall and
  coast sites and the tour voices. Packs hold data, never code.
  The plan is in [issue #1](https://github.com/tweakyourpc/anytown/issues/1).
- Parks: geysers at Yellowstone and the other arches at Arches. [PLACES.md](PLACES.md)
  shows how to build one.
- A contributor guide for sounds and music written as code.

## Known problems

- Niagara Falls: the water looks weak and seems to move upward, there is no
  mist, and the far cliffs break up into thin spikes. It is being rebuilt, with
  boat tours from both sides.
- Horsetail Falls and Minnehaha Falls use the same water and need the same look.
- Washington: the lawns on the National Mall are bare tan ground, not grass.

## To settle

- The New York Times feed used by the news ticker appears to be for
  non-commercial use. Confirm the terms before the game is ever sold. ABC News
  is already the backup source.
