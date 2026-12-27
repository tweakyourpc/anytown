# What's next

Plans for Anytown, USA, in the order we expect to do them. `FEATURES.md` lists
what already works. Last updated December 26, 2026.

## Next: a busier, brighter Times Square

Seen from the air at night, the signs look right but the streets are too empty
and the towers too dark. These three go together.

### 1. Fill the streets
- A steady stream of yellow cabs, city buses and pedicabs on Seventh Avenue and
  the cross streets.
- Food carts with umbrellas, lights and steam on the corners.
- More people on the sidewalks and plaza, and some sitting on the red steps.
- Done when the drone view looks busy from 80 feet up, and the avenue still
  closes to cars on New Year's Eve.

### 2. Light the towers
- Lit windows on the tall buildings that are blank dark walls today, fewer of
  them as the night goes on.
- Colored light on some rooftops and crowns, and red aircraft beacons on the
  tallest.
- Useful in every big city, so build it for all of them, not only New York.
- Done when no large tower near the square is a plain dark wall at 9 PM.

### 3. Let the signs light the buildings
- Glow from the screens on the walls across the street, changing with the
  picture. Today only the pavement gets it.
- Done when you can tell a red sign from a blue one by looking at the wall
  opposite.

Limits for all three: the frame time in Times Square stays under 10 ms on an
RTX 4070 laptop, nothing flickers when the camera moves, and the built game
stays under its size limit.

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

## After that

4. **Wet streets at night.** Stronger reflections of the signs in the pavement
   after rain, using the puddles the game already has.
5. **Real shows at their real theaters.** Lit marquees on 44th, 45th and 46th
   Streets, each with the show now playing there. The listings are already
   loaded for the billboards.
6. **Street life.** Costumed characters, a bucket drummer, people taking
   pictures together, and city sound that grows as you walk in.

## Later ideas

- A walkable inside for the Oculus.
- Elevated subway stations. Trains pass them today, but they aren't built.
- Add-on packs: the core stays one small file that works by itself, and
  everything else is an optional file with a format version. Washington comes
  first: its map is about 1 MB of the 6.6 MB compressed. Then the waterfall and
  coast sites and the tour voices. Packs hold data, never code.
  The plan is in [issue #1](https://github.com/tweakyourpc/anytown/issues/1).
- Parks: geysers at Yellowstone, the other arches at Arches, the four faces of
  Mount Rushmore. [PLACES.md](PLACES.md) shows how to build one.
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
