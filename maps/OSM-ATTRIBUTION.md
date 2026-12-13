# OpenStreetMap data attribution

`washington.osmcity` is derived from OpenStreetMap data.

- Source: OpenStreetMap API map tiles (`api.openstreetmap.org/api/0.6/map`, merged offline at build time)
- Extract: ways and nodes in bounding box `38.868,-77.055,38.912,-77.000` (National Mall, downtown Washington, DC)
- Licence: Open Database License (ODbL) 1.0
- Attribution: © OpenStreetMap contributors

`maps/dc-metro.json` station coordinates are likewise from OpenStreetMap contributors, ODbL.

The packer (`tools/osm_city_pack.py` in the parent OutOnParole repo) performs a local projection and writes a compact runtime blob. It does not change the licence or remove the attribution obligation. Any redistributed build containing this blob must retain this file or an equivalent visible in-game credit.
