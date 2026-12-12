"""Convert the raw USGS float grid to decimetres. See maps/SARASOTA.md."""
import json
import math
import sys
from pathlib import Path
from PIL import Image

source = Image.open(sys.argv[1])
dx, dy, _ = source.tag_v2[33550]
west, north = source.tag_v2[33922][3:5]
w, h = source.size
if (source.mode != 'F' or (w, h) != (352, 224)
        or abs(west + 82.52) > 1e-6 or abs(north - 27.34) > 1e-6
        or max(abs(dx - .0003125), abs(dy - .0003125)) > 1e-9):
    raise ValueError('Expected the Sarasota 3DEP export in geographic coordinates')
grid = []
for y in range(0, h, 2):
    row = []
    for x in range(0, w, 2):
        cells = [source.getpixel((x + i, y + j)) for i in range(2) for j in range(2)]
        if any(not math.isfinite(v) or not -1 < v < 25 for v in cells):
            raise ValueError('Invalid terrain sample')
        row.append(round(10 * sum(cells) / 4))
    grid.append(row)
print(len(grid[0]), len(grid), min(map(min, grid)), max(map(max, grid)))
Path('maps/sarasota-heights.json').write_text(json.dumps({
    'lon': round(west + dx, 8), 'lat': round(north - dy, 8), 'step': round(2 * dx, 8),
    'grid': grid}, separators=(',', ':')).replace('],[', '],\n[') + '\n')
