# OpenStreetMap data attribution

`washington.osmcity` is derived from OpenStreetMap data.

- Source: OpenStreetMap API map tiles (`api.openstreetmap.org/api/0.6/map`, merged offline at build time)
- Extract: ways and nodes in bounding box `38.868,-77.055,38.912,-77.000` (National Mall, downtown Washington, DC)
- Licence: Open Database License (ODbL) 1.0
- Attribution: © OpenStreetMap contributors

`dc-metro.json` contains data © OpenStreetMap contributors under the
[Open Database License 1.0](https://www.openstreetmap.org/copyright). The
[Geofabrik District of Columbia extract](https://download.geofabrik.de/north-america/us/district-of-columbia.html)
had an OSM data timestamp of 2026-12-17T21:20:51Z.

The file retains station and entrance node IDs, mapped stairway IDs where
available, and the route relation IDs used to order the served stops. The
three track arrays contain latitude and longitude pairs in stop order, with
one representative alignment per shared corridor. Each segment covers two
consecutive stops. Nearby footways, trees, street lamps and benches are stored
as signed millionths of a degree from the latitude and longitude in
`approaches.origin`.

Entrance offsets in metres (east, south) and headings in radians place the
stairs in walkable space in the city pack. The station interiors, vehicle
models, service timing and turnbacks are game designs.

The packer (`tools/osm_city_pack.py` in the parent OutOnParole repo) performs a local projection and writes a compact runtime blob. It does not change the licence or remove the attribution obligation. Any redistributed build containing this blob must retain this file or an equivalent visible in-game credit.
