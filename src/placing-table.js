// One line for each model that finds its own place in the world:
//
//   model | on | must | never | when | how many | how | size
//
//   on     what it stands or floats on: water, land
//   must   every fact has to hold at the spot
//   never  one of these is enough to keep it away. A line without it does not pass the tests: think of the
//          places where the "must" would still be true and the thing would look absurd.
//   when   facts that change while one looks: hour, month, wind, storm, frost. Outside of them it is not there.
//   how many   the most in one loaded map, then how far apart in metres
//   how    anchor: lies still with its bow to the wind     moor: lies still       loop 300x40 at 6: goes back and
//          forth, 300 m long with turns of 40 m radius, 6 m/s      stand: stands on the ground
//          + other@behind,up: brings that model along, on a line
//   size   how many metres one unit of the model is
//
// A fact is a word (sea), a comparison (room>200) or a choice (sea/lake). facts in placing.js holds them all, and
// a new one is one line there. room is open water around the spot in metres. cargo, cruise, ferry, beach, drift and
// swamp are kilometres to the next such place in ports.js, in its season. We have no charts of depth: a real port of the
// right kind and enough room stand in for it.
export default `
cruiseship    |water|sea, cruise<9, room>230                 |park, river, lake                       |storm<1, frost<1                |1, 900|anchor             |100
midcruise     |water|sea, cruise<9, room>190                 |park, river, lake                       |storm<1, frost<1                |1, 900|anchor             |100
containership |water|cargo<9, room>210                       |park, wild, beach<3                     |frost<1                         |2, 700|anchor             |100
harborferry   |water|ferry<5, room>85                        |park, wild                              |hour>5, hour<23, storm<1, frost<1|2, 500|loop 420x45 at 6   |50
tugboat       |water|cargo<6, room>32                        |park, wild, lat>62, beach<3             |frost<1                         |3, 260|loop 160x30 at 3   |1
centerconsole |water|sea, air>17, room>26                    |lat>43, no-motors, wild, cargo<1.5      |light>0, wind<9, storm<1        |4, 180|anchor             |1
parasailboat  |water|sea, beach<7, room>110, shore>140       |no-motors, wild, cargo<4, bridge<400    |hour>9, hour<18, light>8, wind<8, storm<1, air>20|1, 900|loop 260x95 at 7 + parasail@85,55|1
driftboat     |water|river, drift<30, room>5                 |sea, lake, town, cargo<20               |light>0, wind<9, storm<1, frost<1|2, 220|anchor            |1
airboat       |water|swamp<14, room>5                        |sea, town, cargo<8                      |light>0, wind<11, storm<1       |2, 260|anchor             |1
`
